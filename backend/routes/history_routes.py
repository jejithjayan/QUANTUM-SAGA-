"""User dashboard, saved projects, and execution history routes (JWT protected)."""

from fastapi import APIRouter, Depends

from services.result_service import get_dashboard_stats, get_user_experiments
from utils.security import get_current_user

router = APIRouter(prefix="/api/history", tags=["Dashboard & History"])


@router.get("/dashboard")
async def dashboard_summary(current_user: dict = Depends(get_current_user)):
    """Return aggregated QuantumSage metrics, recent activity, and saved circuits."""
    return await get_dashboard_stats(current_user["sub"])


@router.get("/experiments")
async def list_experiments(current_user: dict = Depends(get_current_user)):
    """List full experiment history for the authenticated user."""
    items = await get_user_experiments(current_user["sub"], limit=60)
    return {"experiments": items}
