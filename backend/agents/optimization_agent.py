"""QAOA Optimization Agent: executes combinatorial optimization on Qiskit AerSimulator."""

from typing import Any, Dict

from quantum.qaoa_optimizer import run_qaoa_optimization
from services.visualization_service import build_qaoa_visualizations


class QAOAOptimizationAgent:
    """Specialized agent for MODULE C: Quantum Optimization (QAOA)."""

    name = "QAOA Optimization Agent"

    async def execute(self, params: Dict[str, Any]) -> Dict[str, Any]:
        result = run_qaoa_optimization(
            problem_type=params.get("problem_type", "maxcut"),
            num_nodes=int(params.get("num_nodes") or 4),
            edges=params.get("edges"),
            reps=int(params.get("reps") or 2),
            shots=int(params.get("shots") or 1024),
            maxiter=int(params.get("maxiter") or 60),
            optimizer_name=params.get("optimizer", "COBYLA"),
            tasks=params.get("tasks"),
        )
        visualizations = build_qaoa_visualizations(result)

        return {
            "agent": self.name,
            "status": "completed",
            "title": result["problem_description"],
            "code": result["code"],
            "circuit_data": {
                "num_qubits": result["qaoa_config"]["num_qubits"],
                "ascii_diagram": result["ascii_diagram"],
                "circuit_depth": result["qaoa_config"]["circuit_depth"],
            },
            "results": result,
            "visualizations": visualizations,
        }
