"""Quantum Machine Learning Studio API routes."""

import io
from typing import Optional

import pandas as pd
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status

from agents.explanation_agent import ExplanationAgent
from agents.quantum_ml_agent import QuantumMLAgent
from models.experiment_model import QMLTrainRequest
from services.result_service import save_experiment_record
from utils.security import get_optional_user

router = APIRouter(prefix="/api/qml", tags=["Quantum Machine Learning"])
qml_agent = QuantumMLAgent()
explanation_agent = ExplanationAgent()


@router.get("/datasets")
async def list_builtin_datasets():
    """Return built-in educational QML datasets."""
    return {
        "datasets": [
            {"id": "moons", "name": "Two Moons (Non-Linear)", "features": 2, "samples": 120},
            {"id": "circles", "name": "Concentric Circles", "features": 2, "samples": 120},
            {"id": "iris_binary", "name": "Iris Binary (Setosa vs Versicolor)", "features": 4, "samples": 100},
            {"id": "wine_binary", "name": "Wine Binary Chemistry", "features": 13, "samples": 130},
        ]
    }


@router.post("/preview-csv")
async def preview_uploaded_csv(file: UploadFile = File(...)):
    """Parse an uploaded CSV file and return column names, preview rows, and raw text."""
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Please upload a valid .csv file.")
    raw_bytes = await file.read()
    if len(raw_bytes) > 2 * 1024 * 1024:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="CSV file must be under 2 MB.")
    csv_text = raw_bytes.decode("utf-8", errors="replace")
    try:
        df = pd.read_csv(io.StringIO(csv_text))
    except Exception as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Failed to parse CSV: {exc}")

    return {
        "filename": file.filename,
        "rows": int(df.shape[0]),
        "columns": list(df.columns),
        "preview": df.head(8).fillna("").to_dict(orient="records"),
        "csv_content": csv_text,
    }


@router.post("/train")
async def train_quantum_classifier(
    payload: QMLTrainRequest,
    current_user: Optional[dict] = Depends(get_optional_user),
):
    """Train a PennyLane + PyTorch Variational Quantum Classifier and benchmark classical models."""
    try:
        out = await qml_agent.execute(payload.model_dump())
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))

    out["explanation"] = await explanation_agent.explain_execution(
        intent="QUANTUM_ML",
        user_prompt=f"Train VQC on {payload.dataset_name}",
        payload=out,
    )

    if current_user:
        await save_experiment_record(
            user_id=current_user["sub"],
            experiment_type="qml",
            input_parameters={
                "dataset_name": payload.dataset_name,
                "num_qubits": payload.num_qubits,
                "num_layers": payload.num_layers,
                "epochs": payload.epochs,
            },
            execution_status="completed",
            results={
                "test_accuracy": out["results"]["metrics"]["test_accuracy"],
                "best_classical": (out["results"].get("classical_comparison") or {}).get("best_classical_accuracy"),
            },
        )

    return out
