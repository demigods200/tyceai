from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    ENVIRONMENT: str = "dev"

    MODEL: str
    OPENAI_API_KEY: str
    ANTHROPIC_API_KEY: str
    LITELLM_LOG: str

    AWS_ACCESS_KEY_ID: str
    AWS_SECRET_ACCESS_KEY: str
    AWS_REGION: str
    S3_BUCKET_NAME_PREFIX: str = "tyce"

    # Database Connection Settings
    DATABASE_URL: str | None = None
    POSTGRES_HOST: str = "db"
    POSTGRES_PORT: int = 5432
    POSTGRES_DB: str
    POSTGRES_USER: str
    POSTGRES_PASSWORD: str

    # Database settings
    DB_POOL_SIZE: int = 5

    class Config:
        case_sensitive = True
        env_file = ".env"
        extra = "allow"

    @property
    def allowed_origins(self) -> list[str]:
        if self.ENVIRONMENT == "prod":
            return [
                "https://app.tyce.io",
            ]
        else:
            return [
                "http://localhost:3000",
                "https://dev.tyce.io",
            ]

    @property
    def s3_bucket_name(self) -> str:
        return f"{self.ENVIRONMENT}-{self.S3_BUCKET_NAME_PREFIX}-documents"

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

        return (
            f"postgresql+psycopg://{self.POSTGRES_USER}:{self.POSTGRES_PASSWORD}"
            f"@{self.POSTGRES_HOST}:{self.POSTGRES_PORT}/{self.POSTGRES_DB}"
        )


settings = Settings()
