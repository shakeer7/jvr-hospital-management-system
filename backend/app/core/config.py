import os
from typing import List, Union
from pydantic_settings import BaseSettings
from pydantic import field_validator

class Settings(BaseSettings):
    ENVIRONMENT: str = "production"
    DEBUG: bool = False
    
    # Hospital Defaults
    HOSPITAL_NAME: str = "JVR Hospital"
    TIMEZONE: str = "Asia/Kolkata"
    CURRENCY_CODE: str = "INR"
    CURRENCY_SYMBOL: str = "₹"
    
    # Server network
    HOST: str = "0.0.0.0"
    PORT: int = 8000
    CORS_ORIGINS: Union[str, List[str]] = [
        "http://localhost", 
        "http://localhost:80", 
        "http://localhost:3000", 
        "http://localhost:5173", 
        "http://127.0.0.1", 
        "http://127.0.0.1:80", 
        "http://127.0.0.1:3000", 
        "http://127.0.0.1:5173"
    ]
    
    @field_validator("CORS_ORIGINS", mode="before")
    def parse_cors_origins(cls, v):
        if isinstance(v, str):
            return [origin.strip() for origin in v.split(",") if origin.strip()]
        return v

    # Database
    DATABASE_URL: str = (
        os.getenv("DATABASE_URL")
        or (
            f"sqlite:///{os.path.join(os.getenv('JVR_DATA_DIR'), 'jvr_hospital.db').replace('\\', '/')}"
            if os.getenv("JVR_DATA_DIR")
            else "sqlite:///./jvr_hospital.db"
        )
    )
    
    # Security
    SECRET_KEY: str = os.getenv("SECRET_KEY", "jvr-hospital-default-secure-secret-key-change-in-production-2026")
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 480
    SESSION_INACTIVITY_TIMEOUT_MINUTES: int = 30
    
    # Rate Limiting
    MAX_LOGIN_ATTEMPTS: int = 5
    LOCKOUT_DURATION_MINUTES: int = 15
    
    # Storage & Backups
    STORAGE_DIR: str = "./storage"
    BACKUP_DIR: str = "./backups"
    BACKUP_RETENTION_DAYS: int = 30

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"
        extra = "ignore"

settings = Settings()
