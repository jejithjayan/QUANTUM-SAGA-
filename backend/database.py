"""MongoDB async database connection and collection helpers."""

import logging
from typing import Optional

from motor.motor_asyncio import AsyncIOMotorClient, AsyncIOMotorDatabase
from pymongo import ASCENDING, DESCENDING

from config import get_settings

logger = logging.getLogger("quantumsage.database")

_client: Optional[AsyncIOMotorClient] = None
_db: Optional[AsyncIOMotorDatabase] = None


async def connect_to_mongo() -> None:
    """Initialize MongoDB connection and ensure indexes."""
    global _client, _db
    settings = get_settings()
    _client = AsyncIOMotorClient(
        settings.MONGODB_URL,
        serverSelectionTimeoutMS=5000,
    )
    _db = _client[settings.MONGODB_DB_NAME]
    try:
        await _client.admin.command("ping")
        logger.info("Connected to MongoDB at %s (db=%s)", settings.MONGODB_URL, settings.MONGODB_DB_NAME)
        await ensure_indexes()
    except Exception as exc:
        logger.error("MongoDB connection warning: %s", exc)


async def close_mongo_connection() -> None:
    """Close MongoDB client on application shutdown."""
    global _client, _db
    if _client is not None:
        _client.close()
    _client = None
    _db = None


def get_database() -> AsyncIOMotorDatabase:
    """Return active database instance."""
    global _client, _db
    if _db is None:
        settings = get_settings()
        _client = AsyncIOMotorClient(settings.MONGODB_URL, serverSelectionTimeoutMS=5000)
        _db = _client[settings.MONGODB_DB_NAME]
    return _db


async def ensure_indexes() -> None:
    """Create indexes for Users, Conversations, Experiments, and SavedCircuits."""
    db = get_database()
    await db["Users"].create_index([("email", ASCENDING)], unique=True)
    await db["Users"].create_index([("username", ASCENDING)], unique=True)
    await db["Conversations"].create_index([("user_id", ASCENDING), ("updated_at", DESCENDING)])
    await db["Experiments"].create_index([("user_id", ASCENDING), ("created_at", DESCENDING)])
    await db["SavedCircuits"].create_index([("user_id", ASCENDING), ("created_at", DESCENDING)])
