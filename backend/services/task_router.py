"""Structured Task Router mapping validated intents to specialized quantum & reasoning agents."""

from typing import Dict

INTENT_TO_AGENT: Dict[str, str] = {
    "QUANTUM_CIRCUIT": "Quantum Circuit Agent",
    "QUANTUM_ML": "Quantum ML Agent",
    "QAOA_OPTIMIZATION": "QAOA Optimization Agent",
    "VQE_SIMULATION": "VQE Simulation Agent",
    "CODE_GENERATION": "Quantum Code Assistant",
    "CODE_EXPLANATION": "Quantum Code Assistant",
    "RESULT_ANALYSIS": "Result Analysis Agent",
    "MATH_SOLVER": "QuantumSage Math & Reasoning Agent",
    "GENERAL_QUESTION": "QuantumSage Conversational Agent",
}

VALID_INTENTS = set(INTENT_TO_AGENT.keys())


def resolve_agent_for_intent(intent: str) -> str:
    """Map intent string to canonical agent name, defaulting safely to GENERAL_QUESTION."""
    normalized = (intent or "").upper().strip()
    if normalized not in VALID_INTENTS:
        return INTENT_TO_AGENT["GENERAL_QUESTION"]
    return INTENT_TO_AGENT[normalized]
