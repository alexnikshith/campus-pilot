from pydantic_settings import BaseSettings, SettingsConfigDict
from pydantic import Field
from typing import List
import os

class Settings(BaseSettings):
    APP_NAME: str = "PlacementPilot"
    APP_ENV: str = "development"
    DEBUG: bool = True
    API_V1_PREFIX: str = "/api/v1"
    
    # Security
    SECRET_KEY: str = Field(
        default="dev_secret_key_change_in_production_min32chars_placementpilot",
        description="Secret key for JWT generation and cryptographic operations"
    )
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440  # 24 hours
    ALGORITHM: str = "HS256"
    
    # Rate Limiting (Brute-force protection on auth endpoints)
    RATE_LIMIT_LOGIN_ATTEMPTS: int = 5
    RATE_LIMIT_WINDOW_SECONDS: int = 300  # 5 minutes lockout window
    
    # CORS (supports comma-separated list of origins in FRONTEND_ORIGIN)
    FRONTEND_ORIGIN: str = "http://localhost:5173"
    ENABLE_DOCS: bool = True

    @property
    def is_production(self) -> bool:
        return self.APP_ENV.strip().lower() == "production"

    @property
    def cors_origins(self) -> List[str]:
        origins = [o.strip().rstrip("/") for o in self.FRONTEND_ORIGIN.split(",") if o.strip()]
        if not self.is_production:
            for local_origin in ("http://localhost:3000", "http://127.0.0.1:5173"):
                if local_origin not in origins:
                    origins.append(local_origin)
        return origins

    def validate_production_settings(self) -> None:
        """Fail fast on insecure defaults when APP_ENV=production."""
        if not self.is_production:
            return
        insecure_markers = ("dev_secret", "dev_insecure", "change_in_production")
        if len(self.SECRET_KEY) < 32 or any(m in self.SECRET_KEY.lower() for m in insecure_markers):
            raise RuntimeError(
                "Insecure SECRET_KEY configured in production. Set a cryptographically random "
                "SECRET_KEY (minimum 32 characters) in your environment variables."
            )
        if "localhost" in self.sync_database_url or "127.0.0.1" in self.sync_database_url:
            raise RuntimeError(
                "DATABASE_URL points to localhost in production. Configure a hosted PostgreSQL URL."
            )

    # Database
    DATABASE_URL: str = Field(
        default="postgresql://postgres:postgres@localhost:5432/placementpilot_db",
        description="PostgreSQL connection string"
    )
    DATABASE_POOL_SIZE: int = 10
    DATABASE_MAX_OVERFLOW: int = 20

    @property
    def sync_database_url(self) -> str:
        """
        Normalizes DATABASE_URL for SQLAlchemy 2.0.
        Cloud hosts (Neon, Supabase, Vercel Postgres, AWS) often provide 'postgres://'.
        SQLAlchemy requires 'postgresql://'.
        """
        url = self.DATABASE_URL.strip()
        if url.startswith("postgres://"):
            url = url.replace("postgres://", "postgresql://", 1)
        return url

    # Storage
    STORAGE_DIR: str = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "..", "storage")
    MAX_UPLOAD_SIZE_BYTES: int = 5 * 1024 * 1024  # 5 MB

    # AI Configuration
    AI_PROVIDER: str = "mock"  # gemini, openai, anthropic, mock
    AI_API_KEY: str = ""
    AI_MODEL: str = "gemini-2.5-flash"
    GEMINI_API_KEY: str = ""
    GEMINI_MODEL: str = "gemini-2.5-flash"
    GROQ_API_KEY: str = ""
    GROQ_MODEL: str = "llama-3.3-70b-versatile"

    @property
    def effective_gemini_key(self) -> str:
        if self.GEMINI_API_KEY.strip():
            return self.GEMINI_API_KEY.strip()
        if self.AI_PROVIDER.strip().lower() == "gemini" and self.AI_API_KEY.strip():
            return self.AI_API_KEY.strip()
        return ""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore"
    )

settings = Settings()
