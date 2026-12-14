"""LLM service integrating Ollama (Llama 3.1 8B), optional GPT API, and transparent deterministic fallback."""

import json
import logging
from typing import Any, Dict, List, Optional

import httpx

from config import get_settings

logger = logging.getLogger("quantumsage.llm")


class LLMService:
    """Unified async LLM client with Ollama primary, OpenAI optional, and deterministic fallback."""

    def __init__(self) -> None:
        self.settings = get_settings()

    async def check_ollama_status(self) -> Dict[str, Any]:
        """Check whether local Ollama daemon is reachable and has Llama 3.1."""
        try:
            async with httpx.AsyncClient(timeout=2.5) as client:
                resp = await client.get(f"{self.settings.OLLAMA_BASE_URL}/api/tags")
                if resp.status_code == 200:
                    data = resp.json()
                    models = [m.get("name", "") for m in data.get("models", [])]
                    return {"available": True, "models": models, "target": self.settings.OLLAMA_MODEL}
        except Exception:
            pass
        return {"available": False, "models": [], "target": self.settings.OLLAMA_MODEL}

    async def chat_completion(
        self,
        messages: List[Dict[str, str]],
        json_mode: bool = False,
        preferred_provider: Optional[str] = None,
        temperature: float = 0.2,
    ) -> Dict[str, Any]:
        """
        Send chat messages to Ollama (primary) or OpenAI (optional).
        Returns {"content": str, "provider": str, "model": str, "live_llm": bool}.
        """
        provider = (preferred_provider or self.settings.LLM_PROVIDER).lower()

        # Try Ollama first if selected or auto
        if provider in {"ollama", "auto"}:
            try:
                payload: Dict[str, Any] = {
                    "model": self.settings.OLLAMA_MODEL,
                    "messages": messages,
                    "stream": False,
                    "options": {"temperature": temperature},
                }
                if json_mode:
                    payload["format"] = "json"
                async with httpx.AsyncClient(timeout=self.settings.OLLAMA_TIMEOUT_SECONDS) as client:
                    resp = await client.post(
                        f"{self.settings.OLLAMA_BASE_URL}/api/chat",
                        json=payload,
                    )
                    if resp.status_code == 200:
                        body = resp.json()
                        text = body.get("message", {}).get("content", "")
                        if text:
                            return {
                                "content": text,
                                "provider": "ollama",
                                "model": self.settings.OLLAMA_MODEL,
                                "live_llm": True,
                            }
            except Exception as exc:
                logger.debug("Ollama unavailable (%s); checking fallback.", exc)

        # Try OpenAI if key configured
        if self.settings.OPENAI_API_KEY and provider in {"openai", "auto", "ollama"}:
            try:
                headers = {
                    "Authorization": f"Bearer {self.settings.OPENAI_API_KEY}",
                    "Content-Type": "application/json",
                }
                payload = {
                    "model": self.settings.OPENAI_MODEL,
                    "messages": messages,
                    "temperature": temperature,
                }
                if json_mode:
                    payload["response_format"] = {"type": "json_object"}
                async with httpx.AsyncClient(timeout=25.0) as client:
                    resp = await client.post(
                        f"{self.settings.OPENAI_BASE_URL}/chat/completions",
                        headers=headers,
                        json=payload,
                    )
                    if resp.status_code == 200:
                        data = resp.json()
                        text = data["choices"][0]["message"]["content"]
                        return {
                            "content": text,
                            "provider": "openai",
                            "model": self.settings.OPENAI_MODEL,
                            "live_llm": True,
                        }
            except Exception as exc:
                logger.debug("OpenAI API unavailable (%s).", exc)

        return {
            "content": "",
            "provider": "local-deterministic-engine",
            "model": "rule-nlp-v1",
            "live_llm": False,
        }

    @staticmethod
    def safe_parse_json(raw: str) -> Optional[Dict[str, Any]]:
        """Extract JSON object from LLM text response."""
        if not raw:
            return None
        try:
            return json.loads(raw)
        except Exception:
            start = raw.find("{")
            end = raw.rfind("}")
            if start != -1 and end > start:
                try:
                    return json.loads(raw[start : end + 1])
                except Exception:
                    return None
        return None
