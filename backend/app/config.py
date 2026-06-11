from pydantic_settings import BaseSettings
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    app_name: str = "KelvoxComply"
    database_url: str = f"sqlite:///{BASE_DIR}/data/kelvoxcomply.db"
    upload_dir: str = str(BASE_DIR / "uploads")
    debug: bool = True

    class Config:
        env_file = ".env"


settings = Settings()
