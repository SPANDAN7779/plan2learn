import json
from collections.abc import Mapping
from typing import Protocol

import httpx

from app.ai.config import AISettings
from app.ai.contracts import (
    AIErrorType,
    PreparedAIRequest,
    ProviderHealth,
    ProviderId,
    ProviderOutput,
)
from app.ai.errors import AIProviderError


class AIProvider(Protocol):
    provider_id: ProviderId

    def missing_configuration(self) -> tuple[str, ...]: ...

    def get_capabilities(self) -> tuple[str, ...]: ...

    async def generate(self, request: PreparedAIRequest, model: str) -> ProviderOutput: ...

    async def health_check(self, model: str | None) -> ProviderHealth: ...


class HttpAIProvider:
    """OpenAI-compatible HTTP provider for Bifrost AI Gateway."""

    def __init__(
        self,
        provider_id: ProviderId,
        base_url: str | None,
        api_key: str | None,
        configured_model: str | None,
        timeout_seconds: float,
        *,
        transport: httpx.AsyncBaseTransport | None = None,
    ) -> None:
        self.provider_id = provider_id
        self.base_url = base_url.rstrip("/") if base_url else None
        self.api_key = api_key
        self.configured_model = configured_model
        self.timeout_seconds = timeout_seconds
        self.transport = transport

    def missing_configuration(self) -> tuple[str, ...]:
        required = [
            ("ai_base_url", self.base_url),
            ("ai_api_key", self.api_key),
        ]
        return tuple(name for name, value in required if not value)

    def get_capabilities(self) -> tuple[str, ...]:
        return ("text_generation", "runtime_schema_validation", "health_check")

    def _url(self, path: str) -> str:
        if self.base_url is None:
            raise AIProviderError(
                self.provider_id,
                AIErrorType.NOT_CONFIGURED,
                "AI_BASE_URL is not configured.",
            )
        suffix = path.lstrip("/")
        base = self.base_url
        if base.endswith("/v1") and suffix.startswith("v1/"):
            suffix = suffix[3:]
        return f"{base}/{suffix}"

    def _headers(self) -> dict[str, str]:
        if self.api_key is None:
            raise AIProviderError(
                self.provider_id,
                AIErrorType.NOT_CONFIGURED,
                "AI_API_KEY is not configured.",
            )
        return {
            "Content-Type": "application/json",
            "Authorization": f"Bearer {self.api_key}",
        }

    def _payload(self, request: PreparedAIRequest, model: str) -> dict[str, object]:
        systems = [
            message.content for message in request.messages if message.role.value == "system"
        ]
        non_systems = [
            {"role": message.role.value, "content": message.content}
            for message in request.messages
            if message.role.value != "system"
        ]
        messages: list[dict[str, str]] = []
        if systems:
            messages.append({"role": "system", "content": "\n\n".join(systems)})
        for msg in non_systems:
            if messages and messages[-1]["role"] == msg["role"] and msg["role"] != "system":
                messages[-1]["content"] = f"{messages[-1]['content']}\n\n{msg['content']}"
            else:
                messages.append(dict(msg))
        return {
            "model": model,
            "messages": messages,
            "max_tokens": request.max_output_tokens,
            "stream": False,
        }

    @staticmethod
    def _usage(data: Mapping[str, object]) -> tuple[int | None, int | None]:
        usage = data.get("usage")
        if not isinstance(usage, Mapping):
            return None, None
        input_tokens = usage.get("prompt_tokens", usage.get("input_tokens"))
        output_tokens = usage.get("completion_tokens", usage.get("output_tokens"))
        return (
            input_tokens if isinstance(input_tokens, int) else None,
            output_tokens if isinstance(output_tokens, int) else None,
        )

    def _extract_text(self, data: Mapping[str, object]) -> str:
        choices = data.get("choices")
        if isinstance(choices, list) and choices:
            first = choices[0]
            if isinstance(first, Mapping):
                message = first.get("message")
                if isinstance(message, Mapping):
                    content = message.get("content")
                    if isinstance(content, str) and content.strip():
                        return content
                    if isinstance(content, list):
                        parts = [
                            part.get("text")
                            for part in content
                            if isinstance(part, Mapping) and isinstance(part.get("text"), str)
                        ]
                        extracted = "".join(parts)
                        if extracted.strip():
                            return extracted

        raise AIProviderError(
            self.provider_id,
            AIErrorType.INVALID_RESPONSE,
            "Provider response did not contain generated text.",
            retryable=True,
            fallback_eligible=False,
        )

    @staticmethod
    def _error_for_status(provider_id: ProviderId, status_code: int) -> AIProviderError:
        if status_code in (401, 403):
            return AIProviderError(
                provider_id,
                AIErrorType.AUTH_ERROR,
                "AI gateway authentication failed.",
                status_code=status_code,
                fallback_eligible=False,
            )
        if status_code in (408, 504):
            return AIProviderError(
                provider_id,
                AIErrorType.TIMEOUT,
                "AI gateway request timed out.",
                status_code=status_code,
                retryable=True,
                fallback_eligible=False,
            )
        if status_code == 429:
            return AIProviderError(
                provider_id,
                AIErrorType.RATE_LIMIT,
                "AI gateway rate limit was reached.",
                status_code=status_code,
                retryable=True,
                fallback_eligible=False,
            )
        if status_code in (404, 405):
            return AIProviderError(
                provider_id,
                AIErrorType.MODEL_UNAVAILABLE,
                "AI gateway endpoint or model is unavailable.",
                status_code=status_code,
                fallback_eligible=False,
            )
        return AIProviderError(
            provider_id,
            AIErrorType.PROVIDER_ERROR,
            "AI gateway request failed.",
            status_code=status_code,
            retryable=status_code >= 500,
            fallback_eligible=False,
        )

    async def generate(self, request: PreparedAIRequest, model: str) -> ProviderOutput:
        try:
            async with httpx.AsyncClient(
                timeout=self.timeout_seconds,
                transport=self.transport,
                follow_redirects=True,
            ) as client:
                response = await client.post(
                    self._url("/v1/chat/completions"),
                    headers=self._headers(),
                    json=self._payload(request, model),
                )
        except httpx.TimeoutException as error:
            raise AIProviderError(
                self.provider_id,
                AIErrorType.TIMEOUT,
                "AI gateway request timed out.",
                retryable=True,
                fallback_eligible=False,
            ) from error
        except httpx.RequestError as error:
            raise AIProviderError(
                self.provider_id,
                AIErrorType.NETWORK_ERROR,
                "AI gateway could not be reached.",
                retryable=True,
                fallback_eligible=False,
            ) from error

        if response.is_error:
            raise self._error_for_status(self.provider_id, response.status_code)

        try:
            data = response.json()
        except json.JSONDecodeError as error:
            raise AIProviderError(
                self.provider_id,
                AIErrorType.INVALID_RESPONSE,
                "AI gateway returned invalid JSON.",
                retryable=True,
                fallback_eligible=False,
            ) from error
        if not isinstance(data, Mapping):
            raise AIProviderError(
                self.provider_id,
                AIErrorType.INVALID_RESPONSE,
                "AI gateway returned an invalid response shape.",
                retryable=True,
                fallback_eligible=False,
            )

        text = self._extract_text(data)
        if not text.strip():
            raise AIProviderError(
                self.provider_id,
                AIErrorType.INVALID_RESPONSE,
                "AI gateway returned empty generated text.",
                retryable=True,
                fallback_eligible=False,
            )
        input_tokens, output_tokens = self._usage(data)
        return ProviderOutput(text, input_tokens, output_tokens)

    async def health_check(self, model: str | None) -> ProviderHealth:
        missing = self.missing_configuration()
        selected_model = model or self.configured_model
        if not selected_model:
            missing = (*missing, "model")
        if missing:
            return ProviderHealth(
                provider=self.provider_id,
                status="not_configured",
                model=selected_model,
                protocol="openai_chat_completions",
                missing_configuration=missing,
                capabilities=self.get_capabilities(),
            )

        try:
            async with httpx.AsyncClient(
                timeout=self.timeout_seconds,
                transport=self.transport,
                follow_redirects=True,
            ) as client:
                response = await client.get(
                    self._url("/v1/models"),
                    headers=self._headers(),
                )
        except httpx.TimeoutException:
            return ProviderHealth(
                self.provider_id,
                "unavailable",
                selected_model,
                "openai_chat_completions",
                error_type=AIErrorType.TIMEOUT,
            )
        except httpx.RequestError:
            return ProviderHealth(
                self.provider_id,
                "unavailable",
                selected_model,
                "openai_chat_completions",
                error_type=AIErrorType.NETWORK_ERROR,
            )

        if response.is_error:
            error = self._error_for_status(self.provider_id, response.status_code)
            return ProviderHealth(
                self.provider_id,
                "unavailable",
                selected_model,
                "openai_chat_completions",
                error_type=error.error_type,
            )

        try:
            data = response.json()
        except json.JSONDecodeError:
            return ProviderHealth(
                self.provider_id,
                "unavailable",
                selected_model,
                "openai_chat_completions",
                error_type=AIErrorType.INVALID_RESPONSE,
            )

        if not isinstance(data, Mapping) or not isinstance(data.get("data"), list):
            return ProviderHealth(
                self.provider_id,
                "unavailable",
                selected_model,
                "openai_chat_completions",
                error_type=AIErrorType.INVALID_RESPONSE,
            )

        ids = {
            item.get("id")
            for item in data["data"]
            if isinstance(item, Mapping) and isinstance(item.get("id"), str)
        }
        model_available = selected_model in ids if ids else True
        status = "model_unavailable" if model_available is False else "healthy"
        return ProviderHealth(
            self.provider_id,
            status,
            selected_model,
            "openai_chat_completions",
            error_type=AIErrorType.MODEL_UNAVAILABLE if model_available is False else None,
        )


def create_provider(settings: AISettings) -> HttpAIProvider:
    return HttpAIProvider(
        ProviderId.BIFROST,
        settings.ai_base_url,
        settings.ai_api_key,
        settings.ai_chat_model,
        settings.ai_timeout_seconds,
    )
