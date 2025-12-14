"""
Ergo Visual Coder - FastAPI Backend

Main application entry point for the ErgoScript visual coding platform.
"""
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api import simulation, agents, compile
from app.core.config import settings

app = FastAPI(
    title="Ergo Visual Coder API",
    description="Backend API for the ErgoScript visual coding platform",
    version="0.1.0",
)

# CORS middleware for frontend communication
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include API routers
app.include_router(simulation.router, prefix="/api/v1/simulation", tags=["simulation"])
app.include_router(agents.router, prefix="/api/v1/agents", tags=["agents"])
app.include_router(compile.router, prefix="/api/v1/compile", tags=["compile"])


@app.get("/")
async def root():
    return {"message": "Ergo Visual Coder API", "status": "running"}


@app.get("/health")
async def health_check():
    return {"status": "healthy"}
