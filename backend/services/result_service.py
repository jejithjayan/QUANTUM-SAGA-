"""Persistence and post-processing service for Experiments and SavedCircuits."""

from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from bson import ObjectId

from database import get_database


async def save_experiment_record(
    user_id: Optional[str],
    experiment_type: str,
    input_parameters: Dict[str, Any],
    execution_status: str,
    results: Dict[str, Any],
) -> Optional[str]:
    """Persist an executed quantum experiment in MongoDB for an authenticated user."""
    if not user_id:
        return None
    db = get_database()
    doc = {
        "user_id": user_id,
        "experiment_type": experiment_type,
        "input_parameters": input_parameters,
        "execution_status": execution_status,
        "results": results,
        "created_at": datetime.now(timezone.utc),
    }
    res = await db["Experiments"].insert_one(doc)
    return str(res.inserted_id)


async def get_user_experiments(user_id: str, limit: int = 50) -> List[Dict[str, Any]]:
    """Fetch recent experiments owned by user_id."""
    db = get_database()
    cursor = db["Experiments"].find({"user_id": user_id}).sort("created_at", -1).limit(limit)
    items: List[Dict[str, Any]] = []
    async for doc in cursor:
        items.append({
            "id": str(doc["_id"]),
            "user_id": doc["user_id"],
            "experiment_type": doc["experiment_type"],
            "input_parameters": doc.get("input_parameters", {}),
            "execution_status": doc.get("execution_status", "completed"),
            "results": doc.get("results", {}),
            "created_at": doc["created_at"].isoformat(),
        })
    return items


async def get_dashboard_stats(user_id: str) -> Dict[str, Any]:
    """Aggregate experiment and saved circuit counts for the Dashboard."""
    db = get_database()
    pipeline = [
        {"$match": {"user_id": user_id}},
        {"$group": {"_id": "$experiment_type", "count": {"$sum": 1}}},
    ]
    counts_by_type: Dict[str, int] = {}
    async for row in db["Experiments"].aggregate(pipeline):
        counts_by_type[row["_id"]] = int(row["count"])

    total_saved_circuits = await db["SavedCircuits"].count_documents({"user_id": user_id})
    total_conversations = await db["Conversations"].count_documents({"user_id": user_id})
    total_tasks = sum(counts_by_type.values())

    recent_experiments = await get_user_experiments(user_id, limit=12)

    saved_cursor = db["SavedCircuits"].find({"user_id": user_id}).sort("created_at", -1).limit(20)
    saved_circuits: List[Dict[str, Any]] = []
    async for doc in saved_cursor:
        saved_circuits.append({
            "id": str(doc["_id"]),
            "circuit_name": doc["circuit_name"],
            "circuit_code": doc["circuit_code"],
            "circuit_configuration": doc.get("circuit_configuration", {}),
            "created_at": doc["created_at"].isoformat(),
        })

    return {
        "total_tasks": total_tasks,
        "circuits_generated": counts_by_type.get("circuit", 0) + total_saved_circuits,
        "ml_experiments": counts_by_type.get("qml", 0),
        "optimization_experiments": counts_by_type.get("qaoa", 0),
        "vqe_simulations": counts_by_type.get("vqe", 0),
        "code_assists": counts_by_type.get("code_assistant", 0),
        "total_conversations": total_conversations,
        "recent_activity": recent_experiments,
        "saved_circuits": saved_circuits,
    }


async def delete_saved_circuit(user_id: str, circuit_id: str) -> bool:
    """Delete a saved circuit owned by user_id."""
    if not ObjectId.is_valid(circuit_id):
        return False
    db = get_database()
    res = await db["SavedCircuits"].delete_one({"_id": ObjectId(circuit_id), "user_id": user_id})
    return res.deleted_count > 0
