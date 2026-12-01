import asyncio

import httpx
import pytest
from pydantic import BaseModel

from app.ai.config import AISettings
from app.ai.contracts import (
    AIErrorType,
    AIMessage,
    AIRequest,
    AITaskType,
    MessageRole,
    PreparedAIRequest,
    ProviderHealth,
    ProviderId,
    ProviderOutput,
)
from app.ai.errors import AIProviderError, AIUnavailableError
from app.ai.providers import HttpAIProvider
from app.ai.router import AIProviderRouter
from app.main import create_app


@pytest.fixture(autouse=True)
def reset_ai_env(monkeypatch):
    monkeypatch.delenv("AI_BASE_URL", raising=False)
    monkeypatch.delenv("AI_API_KEY", raising=False)
    monkeypatch.delenv("AI_CHAT_MODEL", raising=False)
    monkeypatch.delenv("AI_DIET_MODEL", raising=False)


def run(coroutine):
    return asyncio.run(coroutine)


def get_response(app, path: str, headers: dict[str, str] | None = None):
    async def request():
        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app),
            base_url="http://testserver",
        ) as client:
            return await client.get(path, headers=headers)

    return run(request())


class AnswerPayload(BaseModel):
    answer: str


class FakeProvider:
    def __init__(self, outcomes: list[object]) -> None:
        self.provider_id = ProviderId.BIFROST
        self.outcomes = outcomes
        self.calls: list[tuple[PreparedAIRequest, str]] = []
        self.configured_model = "groq/openai/gpt-oss-120b"

    def missing_configuration(self) -> tuple[str, ...]:
        return ()

    def get_capabilities(self) -> tuple[str, ...]:
        return ("text_generation", "runtime_schema_validation", "health_check")

    async def generate(self, request: PreparedAIRequest, model: str) -> ProviderOutput:
        self.calls.append((request, model))
        outcome = self.outcomes.pop(0)
        if isinstance(outcome, Exception):
            raise outcome
        return ProviderOutput(str(outcome), input_tokens=12, output_tokens=4)

    async def health_check(self, model: str | None) -> ProviderHealth:
        return ProviderHealth(self.provider_id, "healthy", model, "openai_chat_completions")


class UnconfiguredFakeProvider(FakeProvider):
    def missing_configuration(self) -> tuple[str, ...]:
        return ("ai_base_url", "ai_api_key")


def make_request(
    response_model: type[BaseModel] | None = None,
    task_type: AITaskType = AITaskType.CHAT,
    model_preference: str | None = None,
) -> AIRequest:
    return AIRequest(
        task_type=task_type,
        messages=(AIMessage(MessageRole.USER, "Help me plan."),),
        response_model=response_model,
        model_preference=model_preference,
    )


def test_chat_uses_ai_chat_model_and_parses_structured_output() -> None:
    provider = FakeProvider(['{"answer":"ready"}'])
    settings = AISettings(
        _env_file=None,
        ai_chat_model="groq/openai/gpt-oss-120b",
        ai_diet_model="gemini/gemini-3.8-flash",
    )
    router = AIProviderRouter(settings, provider)

    result = run(router.generate(make_request(AnswerPayload, task_type=AITaskType.CHAT)))

    assert result.provider is ProviderId.BIFROST
    assert result.model == "groq/openai/gpt-oss-120b"
    assert result.fallback_used is False
    assert result.structured == AnswerPayload(answer="ready")
    assert len(provider.calls) == 1


def test_lightweight_tasks_use_ai_diet_model() -> None:
    provider = FakeProvider(['{"answer":"fast"}'])
    settings = AISettings(
        _env_file=None,
        ai_chat_model="groq/openai/gpt-oss-120b",
        ai_diet_model="gemini/gemini-3.8-flash",
    )
    router = AIProviderRouter(settings, provider)

    result = run(router.generate(make_request(AnswerPayload, task_type=AITaskType.PROFILE_EXTRACTION)))

    assert result.model == "gemini/gemini-3.8-flash"
    assert provider.calls[0][1] == "gemini/gemini-3.8-flash"


def test_unconfigured_provider_returns_controlled_error_without_calls() -> None:
    provider = UnconfiguredFakeProvider(["must not be returned"])
    router = AIProviderRouter(AISettings(_env_file=None), provider)

    with pytest.raises(AIUnavailableError) as raised:
        run(router.generate(make_request()))

    assert raised.value.is_configuration_error is True
    assert raised.value.errors[0].error_type is AIErrorType.NOT_CONFIGURED
    assert provider.calls == []


def test_invalid_structured_response_is_rejected() -> None:
    provider = FakeProvider(['{"answer":4}'])
    router = AIProviderRouter(AISettings(_env_file=None), provider)

    with pytest.raises(AIUnavailableError) as raised:
        run(router.generate(make_request(AnswerPayload)))

    assert raised.value.errors[0].error_type is AIErrorType.INVALID_RESPONSE


def test_authentication_failure_is_normalized_and_does_not_leak_secret() -> None:
    secret = "sk-bifrost-secret"

    def respond(request: httpx.Request) -> httpx.Response:
        assert request.url.path.endswith("/v1/chat/completions")
        return httpx.Response(401, json={"error": "invalid_key", "echo": secret})

    provider = HttpAIProvider(
        ProviderId.BIFROST,
        "https://bifrost.invalid",
        secret,
        "groq/openai/gpt-oss-120b",
        1,
        transport=httpx.MockTransport(respond),
    )

    with pytest.raises(AIProviderError) as raised:
        run(provider.generate(AIProviderRouter._prepare(make_request()), "groq/openai/gpt-oss-120b"))

    assert raised.value.error_type is AIErrorType.AUTH_ERROR
    assert secret not in str(raised.value)


def test_bifrost_adapter_posts_openai_compatible_request() -> None:
    captured: dict[str, object] = {}

    def respond(request: httpx.Request) -> httpx.Response:
        captured["path"] = request.url.path
        captured["authorization"] = request.headers.get("Authorization")
        captured["body"] = httpx.Response(200, content=request.content).json()
        return httpx.Response(
            200,
            json={
                "choices": [{"message": {"content": "bifrost response"}}],
                "usage": {"prompt_tokens": 10, "completion_tokens": 3},
            },
        )

    provider = HttpAIProvider(
        ProviderId.BIFROST,
        "https://bifrost.invalid",
        "sk-bifrost",
        "groq/openai/gpt-oss-120b",
        1,
        transport=httpx.MockTransport(respond),
    )

    output = run(
        provider.generate(AIProviderRouter._prepare(make_request()), "groq/openai/gpt-oss-120b")
    )

    assert captured["path"] == "/v1/chat/completions"
    assert captured["authorization"] == "Bearer sk-bifrost"
    assert captured["body"]["model"] == "groq/openai/gpt-oss-120b"
    assert output.text == "bifrost response"
    assert output.input_tokens == 10
    assert output.output_tokens == 3


def test_health_check_rejects_html_non_json_endpoint() -> None:
    def html_homepage(request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, text="<!DOCTYPE html><html>Render</html>")

    provider = HttpAIProvider(
        ProviderId.BIFROST,
        "https://onrender.com",
        "sk-bifrost",
        "groq/openai/gpt-oss-120b",
        5,
        transport=httpx.MockTransport(html_homepage),
    )

    health = run(provider.health_check("groq/openai/gpt-oss-120b"))
    assert health.status == "unavailable"
    assert health.error_type is AIErrorType.INVALID_RESPONSE


def test_invalid_ai_base_url_is_rejected_at_configuration() -> None:
    with pytest.raises(ValueError, match=r"absolute HTTP\(S\) URL"):
        AISettings(_env_file=None, ai_base_url="not-a-url")


def test_provider_diagnostics_report_missing_configuration_without_secrets() -> None:
    secret = "sk-bifrost-secret"
    response = get_response(
        create_app(AISettings(_env_file=None, ai_base_url=None, ai_api_key=secret)),
        "/api/v1/ai/providers",
    )

    assert response.status_code == 200
    assert secret not in response.text
    assert '"api_key":' not in response.text
    assert "not_configured" in response.text


def test_models_endpoint_exposes_chat_and_diet_models() -> None:
    response = get_response(
        create_app(
            AISettings(
                _env_file=None,
                ai_chat_model="groq/openai/gpt-oss-120b",
                ai_diet_model="gemini/gemini-3.8-flash",
            )
        ),
        "/api/v1/models",
    )
    assert response.status_code == 200
    ids = [m["id"] for m in response.json()["data"]]
    assert ids == ["groq/openai/gpt-oss-120b", "gemini/gemini-3.8-flash"]


def test_provider_diagnostics_are_hidden_outside_development() -> None:
    response = get_response(
        create_app(AISettings(_env_file=None, app_env="production")),
        "/api/v1/ai/providers",
    )

    assert response.status_code == 404


def test_development_frontend_origin_can_read_provider_status() -> None:
    response = get_response(
        create_app(AISettings(_env_file=None)),
        "/api/v1/ai/providers",
        headers={"Origin": "http://localhost:3001"},
    )

    assert response.status_code == 200
    assert response.headers["access-control-allow-origin"] == "http://localhost:3001"
