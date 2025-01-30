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


settings = Settings()
