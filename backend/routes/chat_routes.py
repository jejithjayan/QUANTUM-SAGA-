"""AI Assistant chat and conversation history routes."""

from datetime import datetime, timezone
from typing import Optional

from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException, status

from agents.orchestrator import QuantumSageOrchestrator
from database import get_database
from models.conversation_model import ChatSendRequest
from services.llm_service import LLMService
from utils.security import get_current_user, get_optional_user

router = APIRouter(prefix="/api/chat", tags=["AI Assistant"])
orchestrator = QuantumSageOrchestrator()
llm_service = LLMService()


@router.get("/llm-status")
async def get_llm_status():
    """Report live Ollama Llama 3.1 status and configured providers."""
    ollama = await llm_service.check_ollama_status()
    return {
        "ollama": ollama,
        "openai_configured": bool(llm_service.settings.OPENAI_API_KEY),
        "active_mode": (
            f"ollama:{ollama['target']}"
            if ollama["available"]
            else ("openai" if llm_service.settings.OPENAI_API_KEY else "deterministic-quantum-engine")
        ),
    }


@router.post("/send")
async def send_chat_message(
    payload: ChatSendRequest,
    current_user: Optional[dict] = Depends(get_optional_user),
):
    """Send a natural-language request through the QuantumSage multi-agent orchestrator."""
    user_id = current_user["sub"] if current_user else None

    history = payload.history or []
    if not history and user_id and payload.conversation_id and ObjectId.is_valid(payload.conversation_id):
        db = get_database()
        conv_doc = await db["Conversations"].find_one(
            {"_id": ObjectId(payload.conversation_id), "user_id": user_id}
        )
        if conv_doc:
            history = [
                {"role": m.get("role", "user"), "content": m.get("content", "")}
                for m in conv_doc.get("messages", [])[-10:]
            ]

    response = await orchestrator.process_request(
        message=payload.message,
        user_id=user_id,
        preferred_provider=payload.llm_provider,
        history=history,
    )

    conv_id = payload.conversation_id
    now = datetime.now(timezone.utc)

    # Persist conversation if user is authenticated
    if user_id:
        db = get_database()
        user_msg = {
            "role": "user",
            "content": payload.message,
            "timestamp": now,
        }
        assistant_msg = {
            "role": "assistant",
            "content": response["content"],
            "timestamp": datetime.now(timezone.utc),
            "intent": response["intent"],
            "agent": response["agent"],
            "execution_status": response["execution_status"],
            "code": response.get("code"),
            "code_language": "python",
            "circuit_data": response.get("circuit_data"),
            "results": response.get("results"),
            "visualizations": response.get("visualizations"),
            "explanation": response.get("explanation"),
            "metadata": response.get("metadata"),
        }

        if conv_id and ObjectId.is_valid(conv_id):
            existing = await db["Conversations"].find_one({"_id": ObjectId(conv_id), "user_id": user_id})
            if existing:
                await db["Conversations"].update_one(
                    {"_id": ObjectId(conv_id)},
                    {
                        "$push": {"messages": {"$each": [user_msg, assistant_msg]}},
                        "$set": {"updated_at": datetime.now(timezone.utc)},
                    },
                )
            else:
                conv_id = None

        if not conv_id:
            title = payload.message.strip()[:52] + ("..." if len(payload.message.strip()) > 52 else "")
            res = await db["Conversations"].insert_one({
                "user_id": user_id,
                "title": title,
                "messages": [user_msg, assistant_msg],
                "created_at": now,
                "updated_at": now,
            })
            conv_id = str(res.inserted_id)

    return {
        "conversation_id": conv_id,
        **response,
    }


@router.get("/conversations")
async def list_conversations(current_user: dict = Depends(get_current_user)):
    """List saved chat conversations for the logged-in user."""
    db = get_database()
    cursor = db["Conversations"].find({"user_id": current_user["sub"]}).sort("updated_at", -1).limit(30)
    conversations = []
    async for doc in cursor:
        conversations.append({
            "id": str(doc["_id"]),
            "title": doc.get("title", "Untitled Conversation"),
            "created_at": doc["created_at"].isoformat(),
            "updated_at": doc.get("updated_at", doc["created_at"]).isoformat(),
            "message_count": len(doc.get("messages", [])),
        })
    return {"conversations": conversations}


@router.get("/conversations/{conversation_id}")
async def get_conversation(conversation_id: str, current_user: dict = Depends(get_current_user)):
    """Load full message history for a specific conversation."""
    if not ObjectId.is_valid(conversation_id):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid conversation ID.")
    db = get_database()
    doc = await db["Conversations"].find_one({"_id": ObjectId(conversation_id), "user_id": current_user["sub"]})
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found.")

    messages = []
    for m in doc.get("messages", []):
        item = dict(m)
        if isinstance(item.get("timestamp"), datetime):
            item["timestamp"] = item["timestamp"].isoformat()
        messages.append(item)

    return {
        "id": str(doc["_id"]),
        "title": doc.get("title", "Untitled Conversation"),
        "messages": messages,
        "created_at": doc["created_at"].isoformat(),
    }


@router.delete("/conversations/{conversation_id}")
async def delete_conversation(conversation_id: str, current_user: dict = Depends(get_current_user)):
    """Delete a conversation owned by the current user."""
    if not ObjectId.is_valid(conversation_id):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid conversation ID.")
    db = get_database()
    res = await db["Conversations"].delete_one({"_id": ObjectId(conversation_id), "user_id": current_user["sub"]})
    if res.deleted_count == 0:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found.")
    return {"deleted": True}
