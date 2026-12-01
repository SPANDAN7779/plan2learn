"""Custom SQLAlchemy SQLite dialect for Turso / libSQL over the network.

Uses the official 'libsql' driver when available, with a pure-Python Turso
Hrana v2 HTTP DBAPI fallback so environments without native libsql wheels
(e.g. Windows without Rust toolchain) can still connect to Turso Cloud.
Also bypasses pysqlite-specific create_function calls (e.g. regexp) which
remote libSQL servers do not implement.
"""

import json
import os
import sqlite3
from typing import Any

import httpx
from sqlalchemy.dialects import registry
from sqlalchemy.dialects.sqlite.pysqlite import SQLiteDialect_pysqlite

try:
    import libsql  # type: ignore
except ImportError:
    libsql = None  # type: ignore


class _HranaError(Exception):
    pass


class _HranaCursor:
    def __init__(self, connection: "_HranaConnection") -> None:
        self._conn = connection
        self.description: list[tuple[Any, ...]] | None = None
        self.rowcount: int = -1
        self.lastrowid: int | None = None
        self._rows: list[tuple[Any, ...]] = []
        self._idx: int = 0
        self.arraysize: int = 1

    @staticmethod
    def _encode_arg(val: Any) -> dict[str, Any]:
        if val is None:
            return {"type": "null"}
        if isinstance(val, bool):
            return {"type": "integer", "value": "1" if val else "0"}
        if isinstance(val, int):
            return {"type": "integer", "value": str(val)}
        if isinstance(val, float):
            return {"type": "float", "value": val}
        if isinstance(val, (bytes, bytearray)):
            import base64
            return {"type": "blob", "base64": base64.b64encode(bytes(val)).decode("ascii")}
        return {"type": "text", "value": str(val)}

    @staticmethod
    def _decode_val(cell: dict[str, Any]) -> Any:
        t = cell.get("type")
        if t == "null":
            return None
        if t == "integer":
            return int(cell["value"])
        if t == "float":
            return float(cell["value"])
        if t == "blob":
            import base64
            return base64.b64decode(cell["base64"])
        return cell.get("value")

    def execute(self, operation: str, parameters: Any = None) -> "_HranaCursor":
        op_upper = operation.strip().upper()
        if op_upper in {"COMMIT", "END"}:
            self._conn.commit()
            return self
        if op_upper == "ROLLBACK":
            self._conn.rollback()
            return self

        stmt: dict[str, Any] = {"sql": operation}
        if parameters:
            if isinstance(parameters, dict):
                stmt["named_args"] = [
                    {"name": k, "value": self._encode_arg(v)} for k, v in parameters.items()
                ]
            else:
                stmt["args"] = [self._encode_arg(v) for v in parameters]

        result = self._conn._execute_single(stmt)
        cols = result.get("cols") or []
        if cols:
            self.description = [
                (c.get("name"), None, None, None, None, None, None) for c in cols
            ]
        else:
            self.description = None

        raw_rows = result.get("rows") or []
        self._rows = [
            tuple(self._decode_val(cell) for cell in row)
            for row in raw_rows
        ]
        self._idx = 0
        self.rowcount = result.get("affected_row_count", len(self._rows))
        last_id = result.get("last_insert_rowid")
        self.lastrowid = int(last_id) if last_id is not None else None
        return self

    def executemany(self, operation: str, seq_of_parameters: Any) -> "_HranaCursor":
        for params in seq_of_parameters:
            self.execute(operation, params)
        return self

    def fetchone(self) -> tuple[Any, ...] | None:
        if self._idx >= len(self._rows):
            return None
        row = self._rows[self._idx]
        self._idx += 1
        return row

    def fetchmany(self, size: int | None = None) -> list[tuple[Any, ...]]:
        n = size if size is not None else self.arraysize
        chunk = self._rows[self._idx : self._idx + n]
        self._idx += len(chunk)
        return chunk

    def fetchall(self) -> list[tuple[Any, ...]]:
        rest = self._rows[self._idx :]
        self._idx = len(self._rows)
        return rest

    def close(self) -> None:
        self._rows = []


class _HranaConnection:
    def __init__(self, url: str, auth_token: str = "") -> None:
        http_url = url.replace("libsql://", "https://").rstrip("/")
        if not http_url.startswith("http"):
            http_url = f"https://{http_url}"
        self._base_url = http_url
        self._endpoint = f"{http_url}/v2/pipeline"
        self._headers = {"Content-Type": "application/json"}
        if auth_token:
            self._headers["Authorization"] = f"Bearer {auth_token}"
        self._client = httpx.Client(timeout=30.0)
        self._baton: str | None = None
        self._in_tx: bool = False
        self._tx_pending_begin: bool = False

    def _post_pipeline(self, requests: list[dict[str, Any]]) -> list[dict[str, Any]]:
        payload: dict[str, Any] = {"requests": requests}
        if self._baton:
            payload["baton"] = self._baton
        resp = self._client.post(self._endpoint, headers=self._headers, json=payload)
        if resp.status_code >= 400:
            self._baton = None
            raise _HranaError(f"Turso HTTP error {resp.status_code}: {resp.text}")
        body = resp.json()
        self._baton = body.get("baton")
        base_url = body.get("base_url")
        if base_url:
            self._endpoint = f"{base_url.rstrip('/')}/v2/pipeline"
        results = body.get("results") or []
        if not results:
            raise _HranaError("Empty response from Turso pipeline")
        return results

    def begin(self) -> None:
        if not self._in_tx:
            self._tx_pending_begin = True

    def _execute_single(self, stmt: dict[str, Any]) -> dict[str, Any]:
        sql_upper = (stmt.get("sql") or "").strip().upper()
        if sql_upper.startswith(("BEGIN", "COMMIT", "ROLLBACK", "END")):
            self._tx_pending_begin = False
        elif not self._in_tx and sql_upper.startswith(("INSERT", "UPDATE", "DELETE", "REPLACE")):
            # Emulate standard Python sqlite3 implicit transaction on DML
            self._tx_pending_begin = True
        reqs: list[dict[str, Any]] = []
        if self._tx_pending_begin:
            reqs.append({"type": "execute", "stmt": {"sql": "BEGIN"}})
            self._tx_pending_begin = False
            self._in_tx = True
        reqs.append({"type": "execute", "stmt": stmt})

        results = self._post_pipeline(reqs)
        for item in results:
            if item.get("type") == "error":
                err = item.get("error") or {}
                raise sqlite3.OperationalError(err.get("message") or json.dumps(err))
        last = results[-1]
        return last.get("response", {}).get("result", {})

    def cursor(self) -> _HranaCursor:
        return _HranaCursor(self)

    def commit(self) -> None:
        self._tx_pending_begin = False
        if self._in_tx and self._baton:
            try:
                self._post_pipeline([{"type": "execute", "stmt": {"sql": "COMMIT"}}])
            finally:
                self._in_tx = False

    def rollback(self) -> None:
        self._tx_pending_begin = False
        if self._in_tx and self._baton:
            try:
                self._post_pipeline([{"type": "execute", "stmt": {"sql": "ROLLBACK"}}])
            finally:
                self._in_tx = False

    def close(self) -> None:
        if self._baton:
            try:
                reqs: list[dict[str, Any]] = []
                if self._in_tx:
                    reqs.append({"type": "execute", "stmt": {"sql": "ROLLBACK"}})
                reqs.append({"type": "close"})
                self._post_pipeline(reqs)
            except Exception:
                pass
            self._baton = None
            self._in_tx = False
            self._tx_pending_begin = False
        self._client.close()


class _HranaDBAPI:
    paramstyle = "qmark"
    Error = sqlite3.Error
    OperationalError = sqlite3.OperationalError
    IntegrityError = sqlite3.IntegrityError
    ProgrammingError = sqlite3.ProgrammingError
    InterfaceError = sqlite3.InterfaceError
    DatabaseError = sqlite3.DatabaseError
    DataError = sqlite3.DataError
    NotSupportedError = sqlite3.NotSupportedError
    sqlite_version_info = (3, 45, 0)

    @staticmethod
    def connect(database: str, auth_token: str = "", **_: Any) -> _HranaConnection:
        return _HranaConnection(database, auth_token=auth_token)


class SQLiteDialect_libsql(SQLiteDialect_pysqlite):
    driver = "libsql"
    supports_statement_cache = True

    @classmethod
    def import_dbapi(cls):
        return libsql if libsql is not None else _HranaDBAPI

    def on_connect(self):
        # Bypass dbapi_connection.create_function("regexp", ...)
        return lambda conn: None

    def do_begin(self, dbapi_connection):
        if isinstance(dbapi_connection, _HranaConnection):
            dbapi_connection.begin()

    def do_ping(self, dbapi_connection):
        try:
            cursor = dbapi_connection.cursor()
            cursor.execute("SELECT 1")
            cursor.close()
            return True
        except Exception:
            return False

    def create_connect_args(self, url):
        db_path = url.database
        if url.host:
            scheme = "libsql"
            db_path = f"{scheme}://{url.host}"
            if url.port:
                db_path += f":{url.port}"
            if url.database:
                db_path += f"/{url.database}"
        elif not db_path:
            db_path = ":memory:"

        opts: dict[str, Any] = {}
        auth_token = url.query.get("auth_token", None) or os.getenv("TURSO_AUTH_TOKEN", "")
        if auth_token:
            opts["auth_token"] = auth_token

        return ([db_path], opts)


# Register the dialect so SQLAlchemy recognizes 'sqlite+libsql://...'
registry.register("sqlite.libsql", "app.core.turso_dialect", "SQLiteDialect_libsql")
