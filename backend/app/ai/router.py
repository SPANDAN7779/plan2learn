import json
import logging
from time import perf_counter

from pydantic import ValidationError

from app.ai.config import AISettings
from app.ai.contracts import (
    AIErrorType,
    AIMessage,
    AIRequest,
    AIResult,
    AITaskType,
    MessageRole,
    PreparedAIRequest,
    ProviderHealth,
    ProviderId,
)
from app.ai.errors import AIProviderError, AIUnavailableError
from app.ai.providers import AIProvider, create_provider


logger = logging.getLogger(__name__)

_DIET_TASK_TYPES = frozenset({AITaskType.PROFILE_EXTRACTION, AITaskType.VIDEO_RANKING})


class AIProviderRouter:
    def __init__(
        self,
        settings: AISettings,
        provider: AIProvider | dict[ProviderId, AIProvider] | None = None,
    ) -> None:
        self.settings = settings
        if isinstance(provider, dict):
            self.provider = provider.get(ProviderId.BIFROST) or next(iter(provider.values()), None)
        else:
            self.provider = provider or create_provider(settings)

    def _model_for(self, request: AIRequest) -> str:
        if request.model_preference and request.model_preference.strip():
            return request.model_preference.strip()
        if request.task_type in _DIET_TASK_TYPES and self.settings.ai_diet_model.strip():
            return self.settings.ai_diet_model.strip()
        return self.settings.ai_chat_model.strip()

    @staticmethod
    def _prepare(request: AIRequest) -> PreparedAIRequest:
        messages = request.messages
        if request.response_model is not None:
            schema = json.dumps(request.response_model.model_json_schema(), separators=(",", ":"))
            instruction = (
                "Return only one valid JSON object matching this JSON Schema. "
                "Do not include markdown fences or additional text.\n"
                f"JSON Schema: {schema}"
            )
            messages = (AIMessage(MessageRole.SYSTEM, instruction), *messages)
        return PreparedAIRequest(
            task_type=request.task_type,
            messages=messages,
            response_model=request.response_model,
            max_output_tokens=request.max_output_tokens,
        )

    async def generate(self, request: AIRequest) -> AIResult:
        if self.provider is None:
            raise AIUnavailableError(
                (
                    AIProviderError(
                        ProviderId.BIFROST,
                        AIErrorType.NOT_CONFIGURED,
                        "AI provider is not available.",
                    ),
                )
            )

        if self.provider.missing_configuration():
            raise AIUnavailableError(
                (
                    AIProviderError(
                        self.provider.provider_id,
                        AIErrorType.NOT_CONFIGURED,
                        "AI_BASE_URL or AI_API_KEY is not configured.",
                    ),
                )
            )

        model = self._model_for(request)
        if not model:
            raise AIUnavailableError(
                (
                    AIProviderError(
                        self.provider.provider_id,
                        AIErrorType.MODEL_UNAVAILABLE,
                        "No AI model is configured.",
                    ),
                )
            )

        prepared = self._prepare(request)
        started = perf_counter()

        try:
            output = await self.provider.generate(prepared, model)
            structured = None
            if request.response_model is not None:
                raw_text = output.text.strip()
                if "{" in raw_text and "}" in raw_text:
                    start_idx = raw_text.find("{")
                    end_idx = raw_text.rfind("}") + 1
                    raw_text = raw_text[start_idx:end_idx].strip()
                elif raw_text.startswith("```"):
                    lines = raw_text.splitlines()
                    if lines and lines[0].startswith("```"):
                        lines = lines[1:]
                    if lines and lines[-1].strip().startswith("```"):
                        lines = lines[:-1]
                    raw_text = "\n".join(lines).strip()
                try:
                    structured = request.response_model.model_validate_json(raw_text)
                except (ValidationError, ValueError) as err:
                    logger.warning(
                        "AI response validation error: %s raw_sample=%s",
                        err,
                        raw_text[:200],
                    )
                    raise AIProviderError(
                        self.provider.provider_id,
                        AIErrorType.INVALID_RESPONSE,
                        "AI response did not match the required schema.",
                    ) from None

            latency_ms = round((perf_counter() - started) * 1000)
            logger.info(
                "AI request succeeded task_type=%s provider=%s model=%s latency_ms=%d input_tokens=%s output_tokens=%s",
                request.task_type.value,
                self.provider.provider_id.value,
                model,
                latency_ms,
                output.input_tokens,
                output.output_tokens,
            )
            return AIResult(
                text=output.text,
                structured=structured,
                provider=self.provider.provider_id,
                model=model,
                latency_ms=latency_ms,
                fallback_used=False,
                input_tokens=output.input_tokens,
                output_tokens=output.output_tokens,
            )
        except AIProviderError as error:
            logger.warning(
                "AI request failed task_type=%s provider=%s model=%s error_type=%s",
                request.task_type.value,
                self.provider.provider_id.value,
                model,
                error.error_type.value,
            )
            raise AIUnavailableError((error,)) from error
        except Exception as unhandled_err:
            logger.exception(
                "Unexpected error calling AI provider %s: %s",
                self.provider.provider_id.value,
                unhandled_err,
            )
            raise AIUnavailableError(
                (
                    AIProviderError(
                        self.provider.provider_id,
                        AIErrorType.PROVIDER_ERROR,
                        f"Unexpected error from AI provider: {type(unhandled_err).__name__}",
                    ),
                )
            ) from unhandled_err

    async def provider_health(self) -> tuple[ProviderHealth, ...]:
        if self.provider is None:
            return ()
        return (await self.provider.health_check(self.settings.ai_chat_model),)
