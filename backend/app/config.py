"""
Environment-based configuration using Pydantic BaseSettings.
All settings can be overridden via environment variables.
"""

from pydantic_settings import BaseSettings
from functools import lru_cache


class Settings(BaseSettings):
    # Application
    APP_NAME: str = "Mini Operations ERP"
    DEBUG: bool = False

    # Database
    DATABASE_URL: str = "postgresql+asyncpg://erp_user:erp_pass@db:5432/erp_db"
    DATABASE_URL_SYNC: str = "postgresql://erp_user:erp_pass@db:5432/erp_db"

    # JWT
    JWT_SECRET_KEY: str = "super-secret-key-change-in-production-2024"
    JWT_ALGORITHM: str = "HS256"
    JWT_EXPIRATION_MINUTES: int = 480  # 8 hours

    # CORS
    CORS_ORIGINS: list[str] = [
        "http://localhost:5173",
        "http://localhost:3000",
        "http://127.0.0.1:5173",
    ]

    model_config = {"env_file": ".env", "extra": "ignore"}


@lru_cache()
def get_settings() -> Settings:
    return Settings()
