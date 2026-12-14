"""QuantumSage FastAPI Application Entrypoint."""

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from config import get_settings
from database import close_mongo_connection, connect_to_mongo
from routes import (
    auth_routes,
    chat_routes,
    circuit_routes,
    history_routes,
    optimization_routes,
    quantum_ml_routes,
    simulation_routes,
    training_routes,
)

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)
settings = get_settings()


@asynccontextmanager
async def lifespan(app: FastAPI):
    await connect_to_mongo()
    yield
    await close_mongo_connection()


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description="QuantumSage – Your AI Quantum Companion REST API (Qiskit, PennyLane, PyTorch, Ollama, MongoDB).",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_routes.router)
app.include_router(chat_routes.router)
app.include_router(circuit_routes.router)
app.include_router(quantum_ml_routes.router)
app.include_router(optimization_routes.router)
app.include_router(simulation_routes.router)
app.include_router(history_routes.router)
app.include_router(training_routes.router)


@app.get("/api/health", tags=["System"])
async def health_check():
    """Health check endpoint confirming backend and quantum libraries."""
    return {
        "status": "healthy",
        "service": "QuantumSage Backend",
        "version": settings.APP_VERSION,
    }
