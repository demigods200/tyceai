import warnings
from typing import Literal

from pydantic import model_validator
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    ENVIRONMENT: Literal["local", "dev", "prod"] = "local"
    DEBUG: bool = ENVIRONMENT == "local"

    MODEL: Literal[
        "gpt-4.1-2025-04-14",
        "gpt-5.1-2025-11-13",
        "claude-sonnet-4-5-20250929",
        "claude-haiku-4-5-20251001",
        "claude-opus-4-5-20251101",
    ]
    OPENAI_REASONING_EFFORT: Literal["none", "low", "medium", "high"] = "none"
    OPENAI_TEXT_VERBOSITY: Literal["low", "medium", "high"] = "medium"
    TEMPERATURE: float = 0.5
    SEED: int | None = None
    OPENAI_API_KEY: str
    OPENAI_SERVICE_TIER: Literal["auto", "priority"] = "auto"
    ANTHROPIC_API_KEY: str
    COHERE_API_KEY: str
    LITELLM_LOG: str

    AWS_ACCESS_KEY_ID: str
    AWS_SECRET_ACCESS_KEY: str
    AWS_REGION: str
    S3_BUCKET_NAME_PREFIX: str = "tyce"
    SQS_INGESTION_QUEUE_URL: str = ""

    # Database Connection Settings
    DATABASE_URL: str | None = None
    POSTGRES_USER: str
    POSTGRES_PASSWORD: str
    POSTGRES_HOST: str = "db"
    POSTGRES_PORT: int = 5432
    POSTGRES_DB: str

    DRIVE_FOLDER_DOMAINS: str

    # Database configs, defaults are set to SQLAlchemy defaults! see our defaults in `.env.example`
    # Check DO App Platform DB max connections and number of containers to modify pool settings!
    ISOLATION_LEVEL: Literal["AUTOCOMMIT", "READ UNCOMMITTED", "READ COMMITTED", "REPEATABLE READ", "SERIALIZABLE"] = (
        "READ COMMITTED"  # PostgreSQL default is READ COMMITTED
    )
    MAX_DB_CONNECTIONS: int = 100  # from DO App Platform
    NUM_BACKEND_CONTAINERS: int = 1  # from DO App Platform
    MIN_POOL_SIZE: int = 5
    MAX_POOL_SIZE: int = 10
    MAX_OVERFLOW: int = 10
    POOL_PRE_PING: bool = False
    POOL_TIMEOUT: int = 30  # seconds to wait for connection
    POOL_RECYCLE: int = -1  # seconds before recycling connection
    SQL_ECHO: bool = False  # enable SQL logging
    SQL_POOL_ECHO: bool = False  # enable pool logging
    POOL_CLASS: Literal["async_adapted_queue", "null", "static"] = "async_adapted_queue"

    # Google Drive Auth
    GOOGLE_CLIENT_ID: str
    GOOGLE_CLIENT_SECRET: str

    # Supabase
    SUPABASE_URL: str
    SUPABASE_SECRET: str

    # Stripe
    STRIPE_SECRET_KEY: str
    STRIPE_FREE_PRICE_ID: str
    STRIPE_PAID_PRICE_ID: str
    STRIPE_WEBHOOK_SECRET: str
    STRIPE_API_VERSION: str = "2025-04-30.basil"

    FREE_PRICE_CREDITS: int
    PAID_PRICE_CREDITS: int
    PAID_PRICE: float

    SENTRY_DSN: str
    SENTRY_AUTH_TOKEN: str  # (Optional) for Sentry stack traces with source maps

    LOGFIRE_ENVIRONMENT: Literal["local", "dev", "prod"]  # automatically sets `environment` in all logfire configure()s

    POPPLER_PATH: str | None = None

    # Automatically added by sst dev
    SST_DEV: bool = False

    class Config:
        case_sensitive = True
        env_file = ".env"
        extra = "allow"

    @property
    def poppler_path(self) -> str | None:
        return self.POPPLER_PATH if self.SST_DEV else None

    @property
    def allowed_domain_for_drive_folder(self):
        return self.DRIVE_FOLDER_DOMAINS.split(",")

    @property
    def allowed_origins(self) -> list[str]:
        if self.ENVIRONMENT == "prod":
            return [
                "https://app.tyce.ai",
            ]
        elif self.ENVIRONMENT == "dev":
            return ["https://dev.tyce.ai", "http://localhost:3000"]
        else:
            return [
                "http://localhost:3000",
            ]

    @property
    def s3_endpoint(self) -> str | None:
        if self.ENVIRONMENT == "local":
            return "http://localhost:4566"
        return None  # will default to normal aws endpoint

    @property
    def s3_endpoint_for_frontend(self) -> str | None:
        """Browser can only access local S3 bucket at localhost:PORT"""
        if self.ENVIRONMENT == "local":
            return "http://localhost:4566"
        return None  # if None, then S3 will default to normal AWS endpoint

    @property
    def s3_bucket_name(self) -> str:
        return f"{self.S3_BUCKET_NAME_PREFIX}-{self.ENVIRONMENT}"

    @property
    def database_url(self) -> str:
        """
        Get database URL with psycopg driver, either from DATABASE_URL or construct from parameters.
        Returns URL in format: postgresql+psycopg://user:password@host:port/dbname
        """
        if self.DATABASE_URL:
            # If DATABASE_URL is provided, we still need to replace it as it might come
            # from external sources (like DigitalOcean) with postgresql:// format
            # but SQLAlchemy requires psycopg driver.
            return self.DATABASE_URL.replace("postgresql://", "postgresql+psycopg://")

        db_url = (
            f"postgresql+psycopg://{self.POSTGRES_USER}:{self.POSTGRES_PASSWORD}"
            f"@{self.POSTGRES_HOST}:{self.POSTGRES_PORT}/{self.POSTGRES_DB}"
        )
        db_url = db_url + "?sslmode=require" if self.ENVIRONMENT != "local" else db_url

        return db_url

    @model_validator(mode="after")
    def validate_env_settings(self):
        if self.ENVIRONMENT == "local" and (self.TEMPERATURE != 0.0 or self.SEED is None):
            warnings.warn(
                "TEMPERATURE must be 0.0 and SEED must be set to int for local environment so that we can reproduce tests and run reproducible environment btw developers."
            )
        if self.ENVIRONMENT != "local" and (self.TEMPERATURE == 0.0 or self.SEED is not None):
            raise ValueError("SEED must be set to None and TEMPERATURE must be >0.0 for non-local environments.")
        return self


settings = Settings()  # pyright: ignore[reportCallIssue]
