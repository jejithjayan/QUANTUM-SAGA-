"""VQE Simulation Agent: molecular ground-state energy simulation."""

from typing import Any, Dict

from quantum.vqe_simulator import run_vqe_simulation
from services.visualization_service import build_vqe_visualizations


class VQESimulationAgent:
    """Specialized agent for MODULE D: Molecular Simulation (VQE)."""

    name = "VQE Simulation Agent"

    async def execute(self, params: Dict[str, Any]) -> Dict[str, Any]:
        result = run_vqe_simulation(
            molecule=params.get("molecule", "H2"),
            bond_length=float(params.get("bond_length") or 0.735),
            ansatz=params.get("ansatz", "RealAmplitudes"),
            optimizer_name=params.get("optimizer", "COBYLA"),
            maxiter=int(params.get("maxiter") or 60),
            reps=int(params.get("reps") or 2),
            compute_pes=bool(params.get("compute_pes", False)),
        )
        visualizations = build_vqe_visualizations(result)

        return {
            "agent": self.name,
            "status": "completed",
            "title": f"VQE Molecular Simulation — {result['molecule_info']['name']}",
            "code": result["code"],
            "circuit_data": {
                "num_qubits": result["ansatz_config"]["num_qubits"],
                "ascii_diagram": result["ascii_diagram"],
                "circuit_depth": result["ansatz_config"]["circuit_depth"],
            },
            "results": result,
            "visualizations": visualizations,
        }
