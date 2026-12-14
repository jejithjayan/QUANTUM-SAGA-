"""Pydantic models for AI Assistant conversations and messages."""

from datetime import datetime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class ChatMessage(BaseModel):
    role: str  # "user" | "assistant"
    content: str
    timestamp: datetime = Field(default_factory=datetime.utcnow)
    intent: Optional[str] = None
    agent: Optional[str] = None
    execution_status: Optional[str] = None
    code: Optional[str] = None
    code_language: Optional[str] = "python"
    circuit_data: Optional[Dict[str, Any]] = None
    results: Optional[Dict[str, Any]] = None
    visualizations: Optional[List[Dict[str, Any]]] = None
    explanation: Optional[str] = None
    metadata: Optional[Dict[str, Any]] = None


class ChatSendRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=4000)
    conversation_id: Optional[str] = None
    llm_provider: Optional[str] = None  # optional override: ollama | openai | auto
    history: Optional[List[Dict[str, str]]] = None


class ConversationSummary(BaseModel):
    id: str
    title: str
    created_at: datetime
    updated_at: datetime
    message_count: int


class ConversationDetail(BaseModel):
    id: str
    user_id: str
    title: str
    messages: List[ChatMessage]
    created_at: datetime
    updated_at: datetime
