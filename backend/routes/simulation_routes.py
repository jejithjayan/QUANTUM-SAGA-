"""VQE Molecular Simulation API routes."""

from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, status

from agents.explanation_agent import ExplanationAgent
from agents.vqe_agent import VQESimulationAgent
from models.experiment_model import VQERequest
from quantum.vqe_simulator import MOLECULE_CATALOG
from services.result_service import save_experiment_record
from utils.security import get_optional_user

router = APIRouter(prefix="/api/simulation", tags=["VQE Molecular Simulation"])
vqe_agent = VQESimulationAgent()
explanation_agent = ExplanationAgent()


@router.get("/molecules")
async def list_molecules():
    """Return supported molecular systems for VQE."""
    return {"molecules": [{"id": k, **v} for k, v in MOLECULE_CATALOG.items()]}


@router.post("/vqe")
async def run_vqe(
    payload: VQERequest,
    current_user: Optional[dict] = Depends(get_optional_user),
):
    """Execute VQE ground-state energy simulation for selected molecule."""
    try:
        out = await vqe_agent.execute(payload.model_dump())
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))

    out["explanation"] = await explanation_agent.explain_execution(
        intent="VQE_SIMULATION",
        user_prompt=f"Simulate {payload.molecule} at {payload.bond_length} A",
        payload=out,
    )

    if current_user:
        await save_experiment_record(
            user_id=current_user["sub"],
            experiment_type="vqe",
            input_parameters={
                "molecule": payload.molecule,
                "bond_length": payload.bond_length,
                "ansatz": payload.ansatz,
            },
            execution_status="completed",
            results=out["results"]["energies"],
        )

    return out
