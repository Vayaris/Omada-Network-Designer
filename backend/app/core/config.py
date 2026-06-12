from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    database_url: str = "sqlite+pysqlite:///./omada_designer.db"
    secret_key: str = "dev-only-secret"
    algorithm: str = "HS256"
    access_token_expire_minutes: int = 720
    first_admin_email: str = "admin@local"
    first_admin_password: str = "ChangeMe123!"

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")


@lru_cache
def get_settings() -> Settings:
    return Settings()
