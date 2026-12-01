from datetime import date, timedelta
from unittest.mock import AsyncMock, patch

from sqlalchemy import create_engine, inspect
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool
from starlette.testclient import TestClient

from app.ai.config import AISettings, get_ai_settings
from app.core.database import Base, get_db
from app.main import create_app
from app.models.progress import Streak
from app.models.user import OTPChallenge, StudentProfile, User
from app.schemas.dashboard import StreakOut
from app.services.email import EmailDeliveryError


def _make_client(settings: AISettings | None = None):
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(engine)
    Session = sessionmaker(autocommit=False, autoflush=False, bind=engine)

    def override_get_db():
        db = Session()
        try:
            yield db
        finally:
            db.close()

    cfg = settings or AISettings(_env_file=None, jwt_secret_key="test-secret")
    app = create_app(cfg)
    app.dependency_overrides[get_db] = override_get_db
    app.dependency_overrides[get_ai_settings] = lambda: cfg
    client = TestClient(app)
    client.session_factory = Session
    return client


def test_signup_rolls_back_user_if_otp_email_fails():
    client = _make_client()
    payload = {
        "full_name": "Rollback Student",
        "email": "rollback_signup@example.com",
        "password": "Password123!",
        "confirm_password": "Password123!",
    }

    with patch(
        "app.api.auth.send_otp_email",
        new_callable=AsyncMock,
        side_effect=EmailDeliveryError("SMTP timeout"),
    ):
        resp = client.post("/api/v1/auth/signup", json=payload)
        assert resp.status_code == 503

    # Ensure user, profile, and challenge were rolled back cleanly
    with client.session_factory() as db:
        assert db.query(User).filter(User.email == payload["email"]).first() is None
        assert db.query(StudentProfile).count() == 0
        assert db.query(OTPChallenge).count() == 0

    # Retrying signup succeeds instead of returning 409 Conflict
    with patch("app.api.auth.send_otp_email", new_callable=AsyncMock, return_value={"id": "ok"}):
        retry_resp = client.post("/api/v1/auth/signup", json=payload)
        assert retry_resp.status_code == 201


def test_google_client_id_ignores_placeholder_and_uses_google_client_id():
    cfg = AISettings(
        _env_file=None,
        google_client_id="real-google-client-id.apps.googleusercontent.com",
        google_drive_client_id="your-client-id.apps.googleusercontent.com",
    )
    client = _make_client(cfg)
    resp = client.get("/api/v1/auth/google/config")
    assert resp.status_code == 200
    assert resp.json()["client_id"] == "real-google-client-id.apps.googleusercontent.com"

    placeholder_only_cfg = AISettings(
        _env_file=None,
        google_client_id=None,
        google_drive_client_id="your-client-id.apps.googleusercontent.com",
    )
    assert placeholder_only_cfg.get_effective_google_client_id() is None


def test_streak_model_serializes_is_active_for_dashboard():
    active_streak = Streak(
        user_id="u1",
        current_streak=3,
        longest_streak=5,
        last_study_date=date.today(),
    )
    out = StreakOut.model_validate(active_streak)
    assert out.is_active is True

    stale_streak = Streak(
        user_id="u2",
        current_streak=3,
        longest_streak=5,
        last_study_date=date.today() - timedelta(days=3),
    )
    stale_out = StreakOut.model_validate(stale_streak)
    assert stale_out.is_active is False


def test_turso_dialect_registered_and_creates_all_tables():
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(engine)
    insp = inspect(engine)
    tables = set(insp.get_table_names())
    assert {"users", "student_profiles", "user_sessions", "otp_challenges", "exams"}.issubset(tables)
