from pathlib import Path

from pydantic import SecretStr, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


ROOT_ENV_FILE = Path(__file__).resolve().parents[2] / ".env"

WEBSITE_ORIGINS = [
    "https://www.alsahamed.com",
    "https://mango-field-0a3015403.3.azurestaticapps.net",
]
# Trusted only when DEBUG is on, so never on the live server.
LOCAL_ORIGINS = [
    "http://localhost",
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:3000",
    "http://localhost:8080",
    "http://0.0.0.0:5173",
    "http://frontend:5173",
]


class Settings(BaseSettings):
    MONGODB_URL: str = "mongodb://mongo:27017"
    JWT_SECRET: SecretStr
    REFRESH_PEPPER: SecretStr
    # Signs the QR codes on result reports and invoices. Never change it once it is live.
    REPORT_CHECK_SECRET: SecretStr | None = None
    ACCESS_MINUTES: int = 15
    REFRESH_DAYS: int = 30
    DEBUG: bool = False
    MANAGE_DB_INDEXES: bool = True

    @property
    def allowed_origins(self) -> list[str]:
        return WEBSITE_ORIGINS + (LOCAL_ORIGINS if self.DEBUG else [])

    @field_validator("JWT_SECRET", "REFRESH_PEPPER", "REPORT_CHECK_SECRET", mode="before")
    @classmethod
    def validate_auth_secret(cls, value: object) -> object:
        # Only REPORT_CHECK_SECRET may be left out.
        if value is None:
            return value
        if not isinstance(value, str) or len("".join(value.split())) < 32:
            raise ValueError("must contain at least 32 non-whitespace characters")
        return value

    @field_validator("ACCESS_MINUTES")
    @classmethod
    def validate_access_minutes(cls, value: int) -> int:
        if not 1 <= value <= 1440:
            raise ValueError("must be between 1 and 1440")
        return value

    @field_validator("REFRESH_DAYS")
    @classmethod
    def validate_refresh_days(cls, value: int) -> int:
        if not 1 <= value <= 365:
            raise ValueError("must be between 1 and 365")
        return value

    model_config = SettingsConfigDict(
        env_file=ROOT_ENV_FILE,
        env_file_encoding="utf-8",
        env_ignore_empty=True,
        case_sensitive=False,
        extra="ignore",
    )


settings = Settings()
