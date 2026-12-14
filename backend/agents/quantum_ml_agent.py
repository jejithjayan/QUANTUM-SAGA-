"""Quantum ML Agent: runs PennyLane + PyTorch VQC and classical benchmarks."""

from typing import Any, Dict

from quantum.quantum_ml import train_vqc_classifier
from services.visualization_service import build_qml_visualizations


class QuantumMLAgent:
    """Specialized agent for MODULE B: Variational Quantum Classifier."""

    name = "Quantum ML Agent"

    async def execute(self, params: Dict[str, Any]) -> Dict[str, Any]:
        result = train_vqc_classifier(
            dataset_name=params.get("dataset_name", "moons"),
            csv_content=params.get("csv_content"),
            feature_columns=params.get("feature_columns"),
            target_column=params.get("target_column"),
            num_qubits=int(params.get("num_qubits") or 2),
            num_layers=int(params.get("num_layers") or 2),
            epochs=int(params.get("epochs") or 25),
            learning_rate=float(params.get("learning_rate") or 0.1),
            test_size=float(params.get("test_size") or 0.25),
            scaler=params.get("scaler", "minmax"),
            compare_classical=bool(params.get("compare_classical", True)),
        )
        visualizations = build_qml_visualizations(result)

        return {
            "agent": self.name,
            "status": "completed",
            "title": f"Variational Quantum Classifier ({result['dataset_info']['source_label']})",
            "code": result["code"],
            "circuit_data": {
                "num_qubits": result["model_config"]["num_qubits"],
                "ascii_diagram": result["circuit_diagram"],
            },
            "results": result,
            "visualizations": visualizations,
        }
