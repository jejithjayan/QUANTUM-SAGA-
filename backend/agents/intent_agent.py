"""Intent Detection Agent: classifies natural language into structured quantum routing JSON."""

import re
from typing import Any, Dict, Optional

from pydantic import BaseModel, Field

from agents.math_agent import looks_like_math_query
from services.llm_service import LLMService
from services.task_router import VALID_INTENTS, resolve_agent_for_intent


class IntentClassification(BaseModel):
    intent: str
    task_description: str
    required_parameters: Dict[str, Any] = Field(default_factory=dict)
    selected_agent: str
    execution_requirements: Dict[str, Any] = Field(default_factory=dict)
    needs_clarification: bool = False
    clarification_question: Optional[str] = None
    confidence: float = 0.9
    llm_provider: str = "local-deterministic-engine"


SYSTEM_PROMPT = """You are the Intent Detection Agent for QuantumSage, an AI quantum computing platform.
Classify the user's request into EXACTLY ONE of these intents:
- QUANTUM_CIRCUIT: create, build, simulate, or run a quantum circuit or gates (e.g., Bell state, GHZ, superposition, QFT, Grover, H/CNOT/RX gates).
- QUANTUM_ML: quantum machine learning, VQC, quantum classifier, compare classical neural network with quantum classifier, train on dataset.
- QAOA_OPTIMIZATION: QAOA, Max-Cut, graph optimization, scheduling, TSP optimization.
- VQE_SIMULATION: run or simulate VQE for a molecule (H2, HeH+, LiH, BeH2), compute molecular ground-state energy.
- CODE_GENERATION: write/generate Qiskit or PennyLane code snippet without necessarily running a studio workflow.
- CODE_EXPLANATION: explain, debug, or fix existing quantum Python code provided by the user.
- RESULT_ANALYSIS: analyze or interpret measurement counts, probabilities, or simulation results.
- MATH_SOLVER: solve mathematical calculations, algebraic equations, calculus (derivatives/integrals/limits), or matrix problems.
- GENERAL_QUESTION: normal casual conversation (greetings, small talk) OR conceptual/educational questions (e.g., "Explain the VQE algorithm", "What is entanglement?").

Return STRICT JSON with keys:
{
  "intent": "<ONE_OF_VALID_INTENTS>",
  "task_description": "<concise summary>",
  "required_parameters": { ... },
  "execution_requirements": { "requires_simulator": true/false, "simulator": "qiskit_aer|pennylane|none" },
  "needs_clarification": false,
  "clarification_question": null
}"""


def _deterministic_classify(message: str) -> IntentClassification:
    """Deterministic NLP fallback classifier when Ollama/OpenAI is offline."""
    text = message.lower().strip()
    word_count = len(text.split())

    # Very vague / ambiguous single-word inputs (do not block casual chat words like hi/ok/thanks/lol)
    if word_count <= 1 and text in {"quantum", "run", "simulate", "optimize", "circuit"}:
        return IntentClassification(
            intent="GENERAL_QUESTION",
            task_description="Clarification requested for brief prompt",
            required_parameters={},
            selected_agent=resolve_agent_for_intent("GENERAL_QUESTION"),
            execution_requirements={"requires_simulator": False, "simulator": "none"},
            needs_clarification=True,
            clarification_question=(
                "Could you tell me a bit more about what you'd like to do? For example: "
                "'Generate a Bell state', 'Solve a 4-node Max-Cut with QAOA', "
                "'Build and compare a Quantum Classifier', or 'Simulate H2 with VQE'."
            ),
            confidence=0.6,
        )

    # Code explanation / debugging when code block or explicit debug ask is present
    if ("```" in message or "def " in text or "quantumcircuit(" in text or "qml." in text) and any(
        k in text for k in ["explain", "debug", "fix", "error", "bug", "what does this code", "check"]
    ):
        framework = "pennylane" if ("pennylane" in text or "qml." in text) else "qiskit"
        return IntentClassification(
            intent="CODE_EXPLANATION",
            task_description="Explain or debug provided quantum code",
            required_parameters={"framework": framework, "code": message},
            selected_agent=resolve_agent_for_intent("CODE_EXPLANATION"),
            execution_requirements={"requires_simulator": False, "simulator": "none"},
        )

    # Math problems (arithmetic, algebra, calculus, linear algebra)
    if looks_like_math_query(message):
        return IntentClassification(
            intent="MATH_SOLVER",
            task_description=f"Solve mathematical problem: {message[:100]}",
            required_parameters={"expression": message},
            selected_agent=resolve_agent_for_intent("MATH_SOLVER"),
            execution_requirements={"requires_simulator": False, "simulator": "none"},
        )

    # Conceptual educational questions ("Explain VQE algorithm", "What is a qubit?")
    is_conceptual = any(
        text.startswith(prefix)
        for prefix in ["explain the ", "what is ", "how does ", "why does ", "define ", "tell me about "]
    ) and not any(k in text for k in ["run ", "simulate ", "execute ", "generate ", "create ", "build ", "solve ", "compare "])

    if is_conceptual and not any(k in text for k in ["bell state", "ghz", "circuit for"]):
        return IntentClassification(
            intent="GENERAL_QUESTION",
            task_description=f"Answer conceptual question: {message[:120]}",
            required_parameters={"topic": message},
            selected_agent=resolve_agent_for_intent("GENERAL_QUESTION"),
            execution_requirements={"requires_simulator": False, "simulator": "none"},
        )

    # Result analysis
    if any(k in text for k in ["analyze result", "interpret counts", "analyze my", "what do these counts", "result analysis"]):
        return IntentClassification(
            intent="RESULT_ANALYSIS",
            task_description="Analyze quantum execution results",
            required_parameters={"raw_input": message},
            selected_agent=resolve_agent_for_intent("RESULT_ANALYSIS"),
            execution_requirements={"requires_simulator": False, "simulator": "none"},
        )

    # VQE Molecular simulation
    if any(k in text for k in ["vqe", "molecule", "molecular", "lih", "heh+", "beh2", "ground state", "ground-state", "hamiltonian"]) or re.search(r"\bh2\b", text):
        molecule = "H2"
        if "lih" in text:
            molecule = "LiH"
        elif "heh" in text:
            molecule = "HeH+"
        elif "beh2" in text:
            molecule = "BeH2"
        bond_match = re.search(r"(\d+\.\d+)\s*(a|angstrom)?", text)
        bond_length = float(bond_match.group(1)) if bond_match else (1.546 if molecule == "LiH" else 0.735)
        bond_length = max(0.35, min(bond_length, 3.0))
        return IntentClassification(
            intent="VQE_SIMULATION",
            task_description=f"Run VQE ground-state energy simulation for {molecule}",
            required_parameters={"molecule": molecule, "bond_length": bond_length, "ansatz": "RealAmplitudes"},
            selected_agent=resolve_agent_for_intent("VQE_SIMULATION"),
            execution_requirements={"requires_simulator": True, "simulator": "qiskit_aer"},
        )

    # QAOA Optimization
    if any(k in text for k in ["qaoa", "max-cut", "maxcut", "max cut", "traveling salesman", "tsp", "scheduling", "graph optimization"]):
        ptype = "maxcut"
        if "schedul" in text:
            ptype = "scheduling"
        elif "tsp" in text or "traveling" in text:
            ptype = "tsp"
        nodes_match = re.search(r"(\d+)\s*[- ]?\s*(node|qubit|city|task|vert)", text)
        num_nodes = int(nodes_match.group(1)) if nodes_match else 4
        num_nodes = max(3, min(num_nodes, 6))
        return IntentClassification(
            intent="QAOA_OPTIMIZATION",
            task_description=f"Solve {ptype.upper()} optimization problem using QAOA",
            required_parameters={"problem_type": ptype, "num_nodes": num_nodes, "reps": 2},
            selected_agent=resolve_agent_for_intent("QAOA_OPTIMIZATION"),
            execution_requirements={"requires_simulator": True, "simulator": "qiskit_aer"},
        )

    # Quantum ML / Classifier / Classical vs Quantum comparison
    if any(k in text for k in ["classifier", "vqc", "quantum ml", "machine learning", "pennylane", "neural network", "dataset", "moons", "iris", "circles"]):
        dataset = "moons"
        if "circle" in text:
            dataset = "circles"
        elif "iris" in text:
            dataset = "iris_binary"
        elif "wine" in text:
            dataset = "wine_binary"
        return IntentClassification(
            intent="QUANTUM_ML",
            task_description=f"Train and benchmark PennyLane VQC on {dataset} vs classical baselines",
            required_parameters={"dataset_name": dataset, "num_qubits": 2, "epochs": 20, "compare_classical": True},
            selected_agent=resolve_agent_for_intent("QUANTUM_ML"),
            execution_requirements={"requires_simulator": True, "simulator": "pennylane"},
        )

    # Explicit code generation request without simulation run wording
    if any(k in text for k in ["write code", "generate code", "qiskit code", "pennylane code", "example program", "snippet"]) and "bell" not in text:
        framework = "pennylane" if "pennylane" in text else "qiskit"
        return IntentClassification(
            intent="CODE_GENERATION",
            task_description=f"Generate {framework} code snippet",
            required_parameters={"framework": framework, "prompt": message},
            selected_agent=resolve_agent_for_intent("CODE_GENERATION"),
            execution_requirements={"requires_simulator": False, "simulator": "none"},
        )

    # Quantum Circuit Generation & Simulation
    if any(k in text for k in ["bell", "ghz", "circuit", "qubit", "hadamard", "cnot", "superposition", "entangle", "grover", "qft", "fourier", "teleport", "deutsch", "gate"]):
        return IntentClassification(
            intent="QUANTUM_CIRCUIT",
            task_description=f"Generate and simulate quantum circuit: {message[:100]}",
            required_parameters={"prompt": message, "shots": 1024},
            selected_agent=resolve_agent_for_intent("QUANTUM_CIRCUIT"),
            execution_requirements={"requires_simulator": True, "simulator": "qiskit_aer"},
        )

    return IntentClassification(
        intent="GENERAL_QUESTION",
        task_description=f"General quantum computing inquiry: {message[:100]}",
        required_parameters={"topic": message},
        selected_agent=resolve_agent_for_intent("GENERAL_QUESTION"),
        execution_requirements={"requires_simulator": False, "simulator": "none"},
    )


class IntentAgent:
    """Uses Llama 3.1 (via Ollama) or deterministic NLP to classify user intent."""

    def __init__(self, llm_service: Optional[LLMService] = None) -> None:
        self.llm = llm_service or LLMService()

    async def classify(self, message: str, preferred_provider: Optional[str] = None) -> IntentClassification:
        """Classify user message and validate structured intent JSON."""
        llm_resp = await self.llm.chat_completion(
            messages=[
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": message},
            ],
            json_mode=True,
            preferred_provider=preferred_provider,
            temperature=0.1,
        )

        if llm_resp["live_llm"]:
            parsed = self.llm.safe_parse_json(llm_resp["content"])
            if parsed and parsed.get("intent") in VALID_INTENTS:
                intent = parsed["intent"]
                return IntentClassification(
                    intent=intent,
                    task_description=str(parsed.get("task_description") or message[:120]),
                    required_parameters=parsed.get("required_parameters") or {},
                    selected_agent=resolve_agent_for_intent(intent),
                    execution_requirements=parsed.get("execution_requirements") or {},
                    needs_clarification=bool(parsed.get("needs_clarification", False)),
                    clarification_question=parsed.get("clarification_question"),
                    confidence=0.95,
                    llm_provider=f"{llm_resp['provider']}:{llm_resp['model']}",
                )

        return _deterministic_classify(message)
