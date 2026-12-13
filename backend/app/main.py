import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api import auth, billing, findings, scans, targets
from app.db.session import Base, engine
from app.models import scan, target, usage, user  # noqa: F401

Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="ARGUS Security Intelligence API",
    description="Website Security Intelligence & DevSecOps Platform",
    version="0.1.0",
)

allowed_origins = ["http://localhost:5173"]
frontend_url = os.getenv("FRONTEND_URL")
if frontend_url:
    allowed_origins.append(frontend_url.rstrip("/"))

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(targets.router)
app.include_router(scans.router)
app.include_router(findings.router)
app.include_router(billing.router)

@app.get("/health", tags=["System"])
def health_check():
    return {
        "status": "healthy",
        "service": "argus-backend",
        "version": "0.1.0",
    }