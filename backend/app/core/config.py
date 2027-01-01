from fastapi import HTTPException, status
from pydantic_settings import BaseSettings

DEFAULT_DEV_JWT_SECRET = "agrinexus-dev-secret-key-do-not-use-in-production"


class Settings(BaseSettings):
    app_name: str = "KRISHIOS"
    environment: str = "development"  # development | test | demo | production
    database_url: str = "sqlite:///./krishios.db"  # PostgreSQL/PostGIS URL in docker-compose / live deployments
    jwt_secret: str = DEFAULT_DEV_JWT_SECRET
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 1440
    cors_origins: str = "*"  # Comma-separated allowed origins, e.g. "https://krishios.vercel.app,http://localhost:3000"
    run_create_all_on_startup: bool = True
    demo_mode: bool = True
    data_gov_in_api_key: str = ""
    vision_api_key: str = ""
    vision_api_url: str = ""
    vision_model: str = ""

    model_config = {"env_file": ".env", "extra": "ignore"}

    def cors_origin_list(self) -> list[str]:
        raw = (self.cors_origins or "*").strip()
        if raw == "*":
            return ["*"]
        origins = [item.strip().rstrip("/") for item in raw.split(",") if item.strip()]
        return origins or ["*"]

    def validate_runtime_security(self) -> list[str]:
        warnings: list[str] = []
        if self.jwt_secret == DEFAULT_DEV_JWT_SECRET or len(self.jwt_secret) < 24:
            msg = "JWT_SECRET is using the default or short development key; override JWT_SECRET for live deployments."
            if self.environment.lower() == "production":
                raise RuntimeError(msg)
            warnings.append(msg)
        if self.environment.lower() == "production" and self.cors_origin_list() == ["*"]:
            warnings.append("CORS_ORIGINS is wildcard '*'; set explicit frontend origins for production.")
        return warnings


settings = Settings()


def require_demo_mode():
    if not settings.demo_mode:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="This simulated module is disabled when DEMO_MODE is false.",
        )
