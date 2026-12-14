"""AI Assistant Training & Persona API routes."""

import json
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Response, status
from pydantic import BaseModel, Field

from services.training_service import (
    add_training_example,
    delete_training_example,
    get_persona,
    list_training_examples,
    save_persona,
)
from utils.security import get_optional_user

router = APIRouter(prefix="/api/training", tags=["AI Assistant Training"])


class TrainingExampleRequest(BaseModel):
    user_prompt: str = Field(..., min_length=1, max_length=1500)
    ideal_response: str = Field(..., min_length=1, max_length=4000)
    tags: Optional[List[str]] = None
    source: str = Field("manual", pattern=r"^(manual|correction|imported)$")


class PersonaUpdateRequest(BaseModel):
    assistant_name: str = Field("Sage", min_length=1, max_length=40)
    tone: str = Field("casual", pattern=r"^(casual|study_buddy|concise|researcher)$")
    user_nickname: str = Field("", max_length=40)
    custom_instructions: str = Field(..., min_length=3, max_length=1200)


class BulkTrainingImportRequest(BaseModel):
    examples: List[TrainingExampleRequest] = Field(..., min_length=1, max_length=100)


@router.get("/state")
async def get_training_state(current_user: Optional[dict] = Depends(get_optional_user)):
    """Return current AI persona settings and trained examples."""
    user_id = current_user["sub"] if current_user else None
    persona = await get_persona(user_id)
    examples = await list_training_examples(user_id)
    return {
        "persona": persona,
        "examples": examples,
        "count": len(examples),
    }


@router.post("/persona")
async def update_persona(
    payload: PersonaUpdateRequest,
    current_user: Optional[dict] = Depends(get_optional_user),
):
    """Save assistant name, personality tone, user nickname, and custom instructions."""
    user_id = current_user["sub"] if current_user else None
    updated = await save_persona(
        user_id=user_id,
        assistant_name=payload.assistant_name,
        tone=payload.tone,
        user_nickname=payload.user_nickname,
        custom_instructions=payload.custom_instructions,
    )
    return {"persona": updated}


@router.post("/examples", status_code=status.HTTP_201_CREATED)
async def create_training_example(
    payload: TrainingExampleRequest,
    current_user: Optional[dict] = Depends(get_optional_user),
):
    """Teach the AI assistant a new prompt-response pair."""
    user_id = current_user["sub"] if current_user else None
    item = await add_training_example(
        user_id=user_id,
        user_prompt=payload.user_prompt,
        ideal_response=payload.ideal_response,
        tags=payload.tags,
        source=payload.source,
    )
    return {"example": item}


@router.post("/bulk-import")
async def bulk_import_examples(
    payload: BulkTrainingImportRequest,
    current_user: Optional[dict] = Depends(get_optional_user),
):
    """Batch-import training Q&A pairs."""
    user_id = current_user["sub"] if current_user else None
    saved = []
    for ex in payload.examples:
        item = await add_training_example(
            user_id=user_id,
            user_prompt=ex.user_prompt,
            ideal_response=ex.ideal_response,
            tags=ex.tags,
            source="imported",
        )
        saved.append(item)
    return {"imported_count": len(saved), "examples": saved}


@router.delete("/examples/{example_id}")
async def remove_training_example(
    example_id: str,
    current_user: Optional[dict] = Depends(get_optional_user),
):
    """Delete a trained example by ID."""
    user_id = current_user["sub"] if current_user else None
    ok = await delete_training_example(user_id, example_id)
    if not ok:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Training example not found.")
    return {"deleted": True}


@router.get("/export-jsonl")
async def export_training_jsonl(current_user: Optional[dict] = Depends(get_optional_user)):
    """Export trained conversation pairs as JSONL for Ollama / Llama 3.1 fine-tuning."""
    user_id = current_user["sub"] if current_user else None
    persona = await get_persona(user_id)
    examples = await list_training_examples(user_id, limit=500)
    lines = []
    for ex in examples:
        record = {
            "messages": [
                {"role": "system", "content": persona["custom_instructions"]},
                {"role": "user", "content": ex["user_prompt"]},
                {"role": "assistant", "content": ex["ideal_response"]},
            ]
        }
        lines.append(json.dumps(record))
    content = "\n".join(lines) + ("\n" if lines else "")
    return Response(
        content=content,
        media_type="application/x-ndjson",
        headers={"Content-Disposition": "attachment; filename=quantumsage_training.jsonl"},
    )
