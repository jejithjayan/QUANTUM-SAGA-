"""Quantum Circuit Agent: generates Qiskit circuits and executes them on AerSimulator."""

from typing import Any, Dict

from quantum.circuit_executor import execute_qiskit_circuit
from quantum.circuit_generator import (
    build_qiskit_circuit,
    get_preset_operations,
    parse_natural_language_to_ops,
)
from services.visualization_service import build_circuit_visualizations
from utils.validators import validate_gate_operations


class QuantumCircuitAgent:
    """Specialized agent for MODULE A: Quantum Circuit Generation & Execution."""

    name = "Quantum Circuit Agent"

    async def execute(self, params: Dict[str, Any]) -> Dict[str, Any]:
        prompt = params.get("prompt")
        preset = params.get("preset")
        operations = params.get("operations")
        num_qubits = int(params.get("num_qubits") or 2)
        shots = int(params.get("shots") or 1024)
        seed = int(params.get("seed") or 42)
        title = params.get("name") or "Quantum Circuit"

        if operations:
            valid, msg = validate_gate_operations(operations, num_qubits)
            if not valid:
                raise ValueError(msg)
            ops_list = [op if isinstance(op, dict) else op.model_dump() for op in operations]
        elif preset:
            title, num_qubits, ops_list = get_preset_operations(preset, num_qubits)
        elif prompt:
            title, num_qubits, ops_list = parse_natural_language_to_ops(prompt, params.get("num_qubits"))
        else:
            title, num_qubits, ops_list = get_preset_operations("bell", 2)

        qc, code, gate_steps = build_qiskit_circuit(num_qubits, ops_list)
        sim_result = execute_qiskit_circuit(qc, shots=shots, seed=seed)
        visualizations = build_circuit_visualizations(sim_result)

        return {
            "agent": self.name,
            "status": "completed",
            "title": title,
            "num_qubits": num_qubits,
            "operations": ops_list,
            "gate_steps": gate_steps,
            "code": code,
            "circuit_data": {
                "num_qubits": num_qubits,
                "operations": ops_list,
                "ascii_diagram": sim_result["ascii_diagram"],
                "circuit_depth": sim_result["circuit_depth"],
                "gate_counts": sim_result["gate_counts"],
            },
            "results": sim_result,
            "visualizations": visualizations,
        }
