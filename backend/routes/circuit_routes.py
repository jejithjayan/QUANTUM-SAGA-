"""Quantum Circuit Workspace & Code Assistant API routes."""

from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, status

from agents.circuit_agent import QuantumCircuitAgent
from agents.code_assistant import QuantumCodeAssistant
from agents.explanation_agent import ExplanationAgent
from database import get_database
from models.experiment_model import (
    CircuitBuildRequest,
    CodeAssistRequest,
    SaveCircuitRequest,
)
from services.result_service import delete_saved_circuit, save_experiment_record
from utils.security import get_current_user, get_optional_user

router = APIRouter(prefix="/api/circuits", tags=["Quantum Circuits"])
circuit_agent = QuantumCircuitAgent()
code_assistant = QuantumCodeAssistant()
explanation_agent = ExplanationAgent()


@router.get("/presets")
async def list_circuit_presets():
    """Return supported circuit presets and gate metadata."""
    return {
        "presets": [
            {"id": "bell", "name": "Bell State (|Phi+>)", "qubits": 2, "description": "Maximally entangled 2-qubit pair"},
            {"id": "ghz", "name": "GHZ State (3-Qubit)", "qubits": 3, "description": "3-qubit Greenberger-Horne-Zeilinger entanglement"},
            {"id": "superposition", "name": "Uniform Superposition", "qubits": 3, "description": "Hadamard layer across all qubits"},
            {"id": "grover_2qubit", "name": "2-Qubit Grover Search", "qubits": 2, "description": "Amplifies |11> target state in 1 iteration"},
            {"id": "qft", "name": "Quantum Fourier Transform", "qubits": 3, "description": "3-qubit QFT frequency transformation"},
            {"id": "teleportation", "name": "Quantum Teleportation", "qubits": 3, "description": "Coherent quantum state transfer protocol"},
            {"id": "deutsch_jozsa", "name": "Deutsch-Jozsa Balanced", "qubits": 3, "description": "Determines balanced oracle in 1 query"},
        ],
        "gates": ["h", "x", "y", "z", "cx", "cz", "rx", "ry", "rz", "measure"],
    }


@router.post("/run")
async def run_quantum_circuit(
    payload: CircuitBuildRequest,
    current_user: Optional[dict] = Depends(get_optional_user),
):
    """Build and simulate a quantum circuit on Qiskit AerSimulator."""
    try:
        agent_out = await circuit_agent.execute(payload.model_dump())
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))

    explanation = await explanation_agent.explain_execution(
        intent="QUANTUM_CIRCUIT",
        user_prompt=payload.prompt or payload.name or "Run circuit",
        payload=agent_out,
    )
    agent_out["explanation"] = explanation

    if current_user:
        await save_experiment_record(
            user_id=current_user["sub"],
            experiment_type="circuit",
            input_parameters={
                "name": agent_out["title"],
                "num_qubits": agent_out["num_qubits"],
                "shots": payload.shots,
            },
            execution_status="completed",
            results={
                "counts": agent_out["results"]["counts"],
                "circuit_depth": agent_out["results"]["circuit_depth"],
            },
        )

    return agent_out


@router.post("/save")
async def save_circuit(
    payload: SaveCircuitRequest,
    current_user: dict = Depends(get_current_user),
):
    """Save a quantum circuit to the user's MongoDB SavedCircuits collection."""
    db = get_database()
    now = datetime.now(timezone.utc)
    doc = {
        "user_id": current_user["sub"],
        "circuit_name": payload.circuit_name,
        "circuit_code": payload.circuit_code,
        "circuit_configuration": payload.circuit_configuration,
        "created_at": now,
    }
    res = await db["SavedCircuits"].insert_one(doc)
    return {
        "id": str(res.inserted_id),
        "circuit_name": payload.circuit_name,
        "created_at": now.isoformat(),
    }


@router.get("/saved")
async def get_saved_circuits(current_user: dict = Depends(get_current_user)):
    """List saved circuits for the authenticated user."""
    db = get_database()
    cursor = db["SavedCircuits"].find({"user_id": current_user["sub"]}).sort("created_at", -1).limit(40)
    items = []
    async for doc in cursor:
        items.append({
            "id": str(doc["_id"]),
            "circuit_name": doc["circuit_name"],
            "circuit_code": doc["circuit_code"],
            "circuit_configuration": doc.get("circuit_configuration", {}),
            "created_at": doc["created_at"].isoformat(),
        })
    return {"saved_circuits": items}


@router.delete("/saved/{circuit_id}")
async def remove_saved_circuit(circuit_id: str, current_user: dict = Depends(get_current_user)):
    """Delete a saved circuit owned by the authenticated user."""
    deleted = await delete_saved_circuit(current_user["sub"], circuit_id)
    if not deleted:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Saved circuit not found.")
    return {"deleted": True}


@router.post("/code-assist")
async def quantum_code_assist(
    payload: CodeAssistRequest,
    current_user: Optional[dict] = Depends(get_optional_user),
):
    """Generate, explain, debug, or validate-and-execute Qiskit/PennyLane code in sandbox."""
    out = await code_assistant.execute(payload.model_dump())
    if current_user:
        await save_experiment_record(
            user_id=current_user["sub"],
            experiment_type="code_assistant",
            input_parameters={"action": payload.action, "framework": payload.framework},
            execution_status=out.get("status", "completed"),
            results={"title": out.get("title")},
        )
    return out
