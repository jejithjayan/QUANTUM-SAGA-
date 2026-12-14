"""Central QuantumSage Multi-Agent Orchestrator."""

import logging
from typing import Any, Dict, List, Optional

from agents.circuit_agent import QuantumCircuitAgent
from agents.code_assistant import QuantumCodeAssistant
from agents.explanation_agent import ExplanationAgent
from agents.intent_agent import IntentAgent
from agents.math_agent import MathAgent
from agents.optimization_agent import QAOAOptimizationAgent
from agents.quantum_ml_agent import QuantumMLAgent
from agents.vqe_agent import VQESimulationAgent
from services.llm_service import LLMService
from services.result_service import save_experiment_record

logger = logging.getLogger("quantumsage.orchestrator")


class QuantumSageOrchestrator:
    """
    Central coordinator implementing:
    User Input -> Intent Detection -> Task Router -> Specialized Agent -> Execution -> Result Processing -> Explanation.
    """

    def __init__(self) -> None:
        self.llm_service = LLMService()
        self.intent_agent = IntentAgent(self.llm_service)
        self.circuit_agent = QuantumCircuitAgent()
        self.qml_agent = QuantumMLAgent()
        self.qaoa_agent = QAOAOptimizationAgent()
        self.vqe_agent = VQESimulationAgent()
        self.code_assistant = QuantumCodeAssistant(self.llm_service)
        self.explanation_agent = ExplanationAgent(self.llm_service)
        self.math_agent = MathAgent()

    async def process_request(
        self,
        message: str,
        user_id: Optional[str] = None,
        preferred_provider: Optional[str] = None,
        history: Optional[List[Dict[str, str]]] = None,
    ) -> Dict[str, Any]:
        """Interpret natural language request, route to specialized agent, execute, and explain."""
        classification = await self.intent_agent.classify(message, preferred_provider=preferred_provider)

        # Handle unclear requests politely without pretending execution
        if classification.needs_clarification and classification.clarification_question:
            return {
                "intent": classification.intent,
                "agent": classification.selected_agent,
                "execution_status": "needs_clarification",
                "content": classification.clarification_question,
                "code": None,
                "circuit_data": None,
                "results": None,
                "visualizations": [],
                "explanation": classification.clarification_question,
                "metadata": {
                    "llm_provider": classification.llm_provider,
                    "task_description": classification.task_description,
                },
            }

        intent = classification.intent
        params = dict(classification.required_parameters)
        payload: Dict[str, Any] = {}
        experiment_type: Optional[str] = None

        try:
            if intent == "QUANTUM_CIRCUIT":
                params.setdefault("prompt", message)
                payload = await self.circuit_agent.execute(params)
                experiment_type = "circuit"
            elif intent == "QUANTUM_ML":
                payload = await self.qml_agent.execute(params)
                experiment_type = "qml"
            elif intent == "QAOA_OPTIMIZATION":
                payload = await self.qaoa_agent.execute(params)
                experiment_type = "qaoa"
            elif intent == "VQE_SIMULATION":
                payload = await self.vqe_agent.execute(params)
                experiment_type = "vqe"
            elif intent == "CODE_GENERATION":
                params["action"] = "generate"
                params.setdefault("prompt", message)
                payload = await self.code_assistant.execute(params)
                experiment_type = "code_assistant"
            elif intent == "CODE_EXPLANATION":
                params["action"] = "explain"
                params.setdefault("code", message)
                payload = await self.code_assistant.execute(params)
                experiment_type = "code_assistant"
            elif intent == "MATH_SOLVER":
                math_out = self.math_agent.solve(message)
                steps_md = "\n".join(f"- {s}" for s in math_out.get("steps", []))
                if math_out.get("success"):
                    content = f"**Step-by-Step Solution:**\n\n{steps_md}\n\n**Final Answer:** `{math_out['answer']}`"
                else:
                    content = steps_md
                return {
                    "intent": "MATH_SOLVER",
                    "agent": self.math_agent.name,
                    "execution_status": "completed" if math_out.get("success") else "needs_clarification",
                    "content": content,
                    "code": None,
                    "circuit_data": None,
                    "results": math_out,
                    "visualizations": [],
                    "explanation": content,
                    "metadata": {"llm_provider": classification.llm_provider},
                }
            elif intent == "RESULT_ANALYSIS":
                explanation_res = await self.explanation_agent.answer_general_question(
                    f"Analyze and interpret these quantum computing results:\n{message}",
                    preferred_provider=preferred_provider,
                    history=history,
                    user_id=user_id,
                )
                explanation = explanation_res["content"]
                return {
                    "intent": intent,
                    "agent": "Result Analysis Agent",
                    "execution_status": "completed",
                    "content": explanation,
                    "code": None,
                    "circuit_data": None,
                    "results": None,
                    "visualizations": [],
                    "explanation": explanation,
                    "metadata": {"llm_provider": classification.llm_provider},
                }
            else:
                gen_res = await self.explanation_agent.answer_general_question(
                    message,
                    preferred_provider=preferred_provider,
                    history=history,
                    user_id=user_id,
                )
                return {
                    "intent": "GENERAL_QUESTION",
                    "agent": gen_res.get("assistant_name", "Sage"),
                    "execution_status": "completed",
                    "content": gen_res["content"],
                    "code": None,
                    "circuit_data": None,
                    "results": None,
                    "visualizations": [],
                    "explanation": gen_res["content"],
                    "metadata": {
                        "llm_provider": classification.llm_provider,
                        "matched_training": gen_res.get("matched_training", False),
                    },
                }

            explanation = await self.explanation_agent.explain_execution(
                intent=intent,
                user_prompt=message,
                payload=payload,
                preferred_provider=preferred_provider,
            )

            # Persist experiment ownership in MongoDB if user is authenticated
            if user_id and experiment_type:
                await save_experiment_record(
                    user_id=user_id,
                    experiment_type=experiment_type,
                    input_parameters=params,
                    execution_status=payload.get("status", "completed"),
                    results={"title": payload.get("title"), "summary": explanation[:400]},
                )

            return {
                "intent": intent,
                "agent": payload.get("agent", classification.selected_agent),
                "execution_status": payload.get("status", "completed"),
                "content": explanation,
                "code": payload.get("code"),
                "circuit_data": payload.get("circuit_data"),
                "results": payload.get("results"),
                "visualizations": payload.get("visualizations", []),
                "explanation": explanation,
                "metadata": {
                    "llm_provider": classification.llm_provider,
                    "task_description": classification.task_description,
                    "title": payload.get("title"),
                },
            }

        except Exception as exc:
            logger.exception("Execution failure in orchestrator for intent %s", intent)
            return {
                "intent": intent,
                "agent": classification.selected_agent,
                "execution_status": "failed",
                "content": f"Execution encountered an error: {str(exc)}",
                "code": None,
                "circuit_data": None,
                "results": {"error": str(exc)},
                "visualizations": [],
                "explanation": f"Quantum execution failed safely: {str(exc)}",
                "metadata": {"llm_provider": classification.llm_provider},
            }
