from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from backend.app.core.config import settings
from backend.app.core.database import engine, Base, SessionLocal
from backend.app.utils.seed_data import seed_initial_permissions_and_roles

# Import routers
from backend.app.routers import (
    auth, setup, admin, patients, opd, ipd, emergency, pharmacy, lab, billing, reports, health
)

# Initialize database schema
Base.metadata.create_all(bind=engine)

# Seed initial baseline roles & permissions
with SessionLocal() as db:
    seed_initial_permissions_and_roles(db)

app = FastAPI(
    title="JVR Hospital Management System (HMS)",
    description="Enterprise-grade on-premise hospital information system for JVR Hospital (India).",
    version="1.0.0",
    docs_url="/api/docs",
    redoc_url="/api/redoc"
)

# Configure CORS for local LAN clients
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Global safe exception handler
@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    # Log securely without exposing stack trace or database credentials to client
    print(f"Internal Error processing {request.method} {request.url.path}: {str(exc)}")
    return JSONResponse(
        status_code=500,
        content={"detail": "An internal server error occurred. Please contact the hospital IT administrator."}
    )

# Include API Routers
app.include_router(health.router)
app.include_router(auth.router)
app.include_router(setup.router)
app.include_router(admin.router)
app.include_router(patients.router)
app.include_router(opd.router)
app.include_router(ipd.router)
app.include_router(emergency.router)
app.include_router(pharmacy.router)
app.include_router(lab.router)
app.include_router(billing.router)
app.include_router(reports.router)

@app.get("/")
def root():
    return {
        "hospital": settings.HOSPITAL_NAME,
        "application": "JVR Hospital Management System",
        "status": "ONLINE",
        "api_docs": "/api/docs"
    }
