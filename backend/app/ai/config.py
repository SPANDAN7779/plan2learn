import os
import sys
from urllib.parse import urlsplit

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class AISettings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=None if ("pytest" in sys.modules or os.getenv("PYTEST_CURRENT_TEST")) else ".env",
        env_file_encoding="utf-8",
        env_ignore_empty=True,
        extra="ignore",
        case_sensitive=False,
    )

    app_env: str = "development"
    cors_allowed_origins: list[str] = Field(default_factory=list)
    jwt_secret_key: str | None = Field(default=None, repr=False)

    # Unified AI Gateway (Bifrost / OpenAI-compatible)
    ai_base_url: str | None = None
    ai_api_key: str | None = Field(default=None, repr=False)
    ai_chat_model: str = "groq/openai/gpt-oss-120b"
    ai_diet_model: str = "gemini/gemini-3.8-flash"
    ai_timeout_seconds: float = Field(default=60, gt=0, le=180)

    # YouTube Data API v3
    youtube_api_key: str | None = Field(default=None, repr=False)

    # Google Sign-In / OAuth 2.0
    google_client_id: str | None = None
    google_drive_enabled: bool = False
    google_drive_client_id: str | None = None
    google_drive_client_secret: str | None = Field(default=None, repr=False)
    google_drive_redirect_uri: str = "https://plan2learn.onrender.com/api/v1/ai/drive/callback"
    google_drive_api_key: str | None = None
    google_drive_app_id: str | None = None
    frontend_base_url: str = "https://plan2learn-ashen.vercel.app"

    # Resend Email & OTP Authentication
    resend_api_key: str | None = Field(default=None, repr=False)
    email_from: str = "Plan2Learn <noreply@plan2learn.online>"
    otp_expire_minutes: int = Field(default=5, ge=1, le=60)
    otp_max_attempts: int = Field(default=5, ge=1, le=10)
    otp_resend_cooldown_seconds: int = Field(default=60, ge=10, le=300)

    def get_effective_google_client_id(self) -> str | None:
        for candidate in (self.google_client_id, self.google_drive_client_id):
            if candidate:
                cleaned = candidate.strip()
                if cleaned and not cleaned.startswith("your-"):
                    return cleaned
        return None

    @field_validator("ai_base_url")
    @classmethod
    def validate_ai_base_url(cls, value: str | None) -> str | None:
        if value is None or not value.strip():
            return value
        value = value.strip().rstrip("/")
        parsed = urlsplit(value)
        if parsed.scheme not in {"http", "https"} or not parsed.netloc:
            raise ValueError("AI_BASE_URL must be an absolute HTTP(S) URL.")
        if parsed.query or parsed.fragment:
            raise ValueError("AI_BASE_URL must not include a query or fragment.")
        return value


def get_ai_settings() -> AISettings:
    return AISettings()
