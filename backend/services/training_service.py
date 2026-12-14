"""Custom AI Training & Persona Memory Service (MongoDB + TF-IDF Similarity Retrieval)."""

from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple

from bson import ObjectId
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

from database import get_database

DEFAULT_PERSONA: Dict[str, Any] = {
    "assistant_name": "Sage",
    "tone": "casual",  # casual | study_buddy | concise | researcher
    "user_nickname": "",
    "custom_instructions": (
        "Talk naturally like a friendly, smart companion. Keep everyday conversation relaxed, warm, and human—avoid "
        "robotic AI disclaimers or stiff bullet lists unless explaining technical steps."
    ),
}


def _scope_filter(user_id: Optional[str]) -> Dict[str, Any]:
    if user_id:
        return {"user_id": {"$in": [user_id, "global"]}}
    return {"user_id": "global"}


async def get_persona(user_id: Optional[str] = None) -> Dict[str, Any]:
    """Load persona & connection preferences from MongoDB."""
    db = get_database()
    owner = user_id or "global"
    doc = await db["AssistantPersona"].find_one({"user_id": owner})
    if not doc and user_id:
        doc = await db["AssistantPersona"].find_one({"user_id": "global"})
    if not doc:
        return dict(DEFAULT_PERSONA)
    return {
        "assistant_name": doc.get("assistant_name", DEFAULT_PERSONA["assistant_name"]),
        "tone": doc.get("tone", DEFAULT_PERSONA["tone"]),
        "user_nickname": doc.get("user_nickname", ""),
        "custom_instructions": doc.get("custom_instructions", DEFAULT_PERSONA["custom_instructions"]),
    }


async def save_persona(
    user_id: Optional[str],
    assistant_name: str,
    tone: str,
    user_nickname: str,
    custom_instructions: str,
) -> Dict[str, Any]:
    """Upsert persona & connection preferences in MongoDB."""
    db = get_database()
    owner = user_id or "global"
    now = datetime.now(timezone.utc)
    payload = {
        "user_id": owner,
        "assistant_name": assistant_name.strip() or "Sage",
        "tone": tone.strip() or "casual",
        "user_nickname": user_nickname.strip(),
        "custom_instructions": custom_instructions.strip() or DEFAULT_PERSONA["custom_instructions"],
        "updated_at": now,
    }
    await db["AssistantPersona"].update_one(
        {"user_id": owner},
        {"$set": payload, "$setOnInsert": {"created_at": now}},
        upsert=True,
    )
    return await get_persona(user_id)


async def add_training_example(
    user_id: Optional[str],
    user_prompt: str,
    ideal_response: str,
    tags: Optional[List[str]] = None,
    source: str = "manual",
) -> Dict[str, Any]:
    """Store a new user-taught Q&A or conversation example in MongoDB."""
    db = get_database()
    owner = user_id or "global"
    now = datetime.now(timezone.utc)
    clean_prompt = user_prompt.strip()
    clean_reply = ideal_response.strip()

    # Update existing exact prompt match if present for same owner
    existing = await db["AssistantTraining"].find_one(
        {"user_id": owner, "user_prompt_lower": clean_prompt.lower()}
    )
    if existing:
        await db["AssistantTraining"].update_one(
            {"_id": existing["_id"]},
            {
                "$set": {
                    "ideal_response": clean_reply,
                    "tags": tags or existing.get("tags", ["custom"]),
                    "source": source,
                    "updated_at": now,
                }
            },
        )
        return {
            "id": str(existing["_id"]),
            "user_prompt": clean_prompt,
            "ideal_response": clean_reply,
            "tags": tags or existing.get("tags", ["custom"]),
            "source": source,
            "created_at": existing["created_at"].isoformat(),
        }

    doc = {
        "user_id": owner,
        "user_prompt": clean_prompt,
        "user_prompt_lower": clean_prompt.lower(),
        "ideal_response": clean_reply,
        "tags": tags or ["custom"],
        "source": source,
        "created_at": now,
        "updated_at": now,
    }
    res = await db["AssistantTraining"].insert_one(doc)
    return {
        "id": str(res.inserted_id),
        "user_prompt": clean_prompt,
        "ideal_response": clean_reply,
        "tags": doc["tags"],
        "source": source,
        "created_at": now.isoformat(),
    }


async def list_training_examples(user_id: Optional[str] = None, limit: int = 100) -> List[Dict[str, Any]]:
    """List custom trained Q&A / conversational pairs."""
    db = get_database()
    cursor = (
        db["AssistantTraining"]
        .find(_scope_filter(user_id))
        .sort("updated_at", -1)
        .limit(limit)
    )
    items: List[Dict[str, Any]] = []
    async for doc in cursor:
        items.append({
            "id": str(doc["_id"]),
            "user_prompt": doc["user_prompt"],
            "ideal_response": doc["ideal_response"],
            "tags": doc.get("tags", ["custom"]),
            "source": doc.get("source", "manual"),
            "created_at": doc["created_at"].isoformat(),
        })
    return items


async def delete_training_example(user_id: Optional[str], example_id: str) -> bool:
    """Delete a trained example owned by user or global."""
    if not ObjectId.is_valid(example_id):
        return False
    db = get_database()
    allowed_owners = [user_id, "global"] if user_id else ["global"]
    res = await db["AssistantTraining"].delete_one(
        {"_id": ObjectId(example_id), "user_id": {"$in": allowed_owners}}
    )
    return res.deleted_count > 0


async def find_relevant_training_examples(
    query: str,
    user_id: Optional[str] = None,
    top_k: int = 3,
    min_score: float = 0.40,
) -> List[Tuple[Dict[str, Any], float]]:
    """Retrieve closest user-trained examples using combined word + char-ngram TF-IDF cosine similarity."""
    examples = await list_training_examples(user_id=user_id, limit=250)
    if not examples or not query.strip():
        return []

    q_lower = query.strip().lower()
    # Exact match shortcut
    for ex in examples:
        if ex["user_prompt"].strip().lower() == q_lower:
            return [(ex, 1.0)]

    corpus = [ex["user_prompt"].lower() for ex in examples] + [q_lower]
    try:
        vec_char = TfidfVectorizer(analyzer="char_wb", ngram_range=(3, 5))
        mat_char = vec_char.fit_transform(corpus)
        sims_char = cosine_similarity(mat_char[-1], mat_char[:-1])[0]

        vec_word = TfidfVectorizer(ngram_range=(1, 2))
        mat_word = vec_word.fit_transform(corpus)
        sims_word = cosine_similarity(mat_word[-1], mat_word[:-1])[0]

        combined = 0.55 * sims_word + 0.45 * sims_char
    except Exception:
        return []

    ranked = sorted(
        [(examples[i], float(combined[i])) for i in range(len(examples))],
        key=lambda pair: pair[1],
        reverse=True,
    )
    return [(ex, round(score, 3)) for ex, score in ranked[:top_k] if score >= min_score]
