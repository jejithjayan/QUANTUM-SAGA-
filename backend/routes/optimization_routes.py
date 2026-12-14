"""QAOA Quantum Optimization API routes."""

from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, status

from agents.explanation_agent import ExplanationAgent
from agents.optimization_agent import QAOAOptimizationAgent
from models.experiment_model import QAOARequest
from services.result_service import save_experiment_record
from utils.security import get_optional_user

router = APIRouter(prefix="/api/optimization", tags=["QAOA Optimization"])
qaoa_agent = QAOAOptimizationAgent()
explanation_agent = ExplanationAgent()


@router.post("/run")
async def run_qaoa(
    payload: QAOARequest,
    current_user: Optional[dict] = Depends(get_optional_user),
):
    """Execute QAOA combinatorial optimization (Max-Cut, Scheduling, or TSP)."""
    try:
        out = await qaoa_agent.execute(payload.model_dump())
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))

    out["explanation"] = await explanation_agent.explain_execution(
        intent="QAOA_OPTIMIZATION",
        user_prompt=f"Solve {payload.problem_type} with QAOA",
        payload=out,
    )

    if current_user:
        await save_experiment_record(
            user_id=current_user["sub"],
            experiment_type="qaoa",
            input_parameters={
                "problem_type": payload.problem_type,
                "num_nodes": payload.num_nodes,
                "reps": payload.reps,
            },
            execution_status="completed",
            results={
                "solution": out["results"]["solution"],
                "final_energy": out["results"]["final_energy"],
            },
        )

    return out
