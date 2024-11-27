from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    ENVIRONMENT: str = "dev"
    
    API_V1_STR: str = "/api/v1"
    PROJECT_NAME: str = "Tyce API"
    OPENAI_API_KEY: str
    ANTHROPIC_API_KEY: str
    
    AWS_ACCESS_KEY_ID: str
    AWS_SECRET_ACCESS_KEY: str
    AWS_REGION: str
    S3_BUCKET_NAME: str

    class Config:
        case_sensitive = True
        env_file = ".env"
        extra = "allow"
        
    @property
    def allowed_origins(self) -> list:
        if self.ENVIRONMENT == "prod":
            return [
                "https://app.tyce.io",
            ]
        else:
            return [
                "http://localhost:3000",
                "https://dev.tyce.io",
            ]

settings = Settings()
