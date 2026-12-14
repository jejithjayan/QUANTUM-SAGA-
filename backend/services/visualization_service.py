"""Build Plotly-ready visualization payloads using the strict QuantumSage neon palette (no blue)."""

from typing import Any, Dict, List


# Strict QuantumSage palette — NO blue colors allowed
PALETTE = {
    "pink": "#ff2d95",
    "green": "#39ff14",
    "magenta": "#ff00ff",
    "orange": "#ff6b00",
    "yellow": "#ffff00",
    "bg": "#0a0a0f",
    "surface": "#12121c",
    "grid": "rgba(255, 45, 149, 0.14)",
    "text": "#f4f4f8",
}


def build_circuit_visualizations(sim_result: Dict[str, Any]) -> List[Dict[str, Any]]:
    """Create Plotly trace specs for measurement counts and probability distributions."""
    counts = sim_result.get("counts", {})
    probs = sim_result.get("probabilities", {})
    ideal = sim_result.get("ideal_probabilities", {})

    states = list(counts.keys())
    count_vals = [counts[s] for s in states]
    prob_vals = [round(probs.get(s, 0.0) * 100, 2) for s in states]
    ideal_vals = [round(ideal.get(s, probs.get(s, 0.0)) * 100, 2) for s in states]

    return [
        {
            "id": "measurement_counts",
            "title": "Quantum Measurement Histogram (Shots)",
            "type": "bar",
            "x": states,
            "y": count_vals,
            "x_label": "Basis State |q...>",
            "y_label": "Shot Counts",
            "color": PALETTE["pink"],
        },
        {
            "id": "probability_comparison",
            "title": "Measured vs Ideal Statevector Probability (%)",
            "type": "grouped_bar",
            "x": states,
            "series": [
                {"name": "AerSimulator Measured (%)", "y": prob_vals, "color": PALETTE["green"]},
                {"name": "Ideal Statevector (%)", "y": ideal_vals, "color": PALETTE["magenta"]},
            ],
            "x_label": "Basis State",
            "y_label": "Probability (%)",
        },
    ]


def build_qml_visualizations(qml_result: Dict[str, Any]) -> List[Dict[str, Any]]:
    """Create Plotly visualization specs for VQC training curves and classical comparison."""
    hist = qml_result.get("training_history", {})
    epochs = hist.get("epochs", [])
    classical = qml_result.get("classical_comparison") or {}
    classical_models = classical.get("models", [])

    charts: List[Dict[str, Any]] = [
        {
            "id": "qml_loss",
            "title": "VQC Training & Validation Loss",
            "type": "line",
            "x": epochs,
            "series": [
                {"name": "Train Loss", "y": hist.get("train_loss", []), "color": PALETTE["pink"]},
                {"name": "Val Loss", "y": hist.get("val_loss", []), "color": PALETTE["orange"]},
            ],
            "x_label": "Epoch",
            "y_label": "BCE Loss",
        },
        {
            "id": "qml_accuracy",
            "title": "VQC Training & Validation Accuracy",
            "type": "line",
            "x": epochs,
            "series": [
                {"name": "Train Accuracy", "y": hist.get("train_accuracy", []), "color": PALETTE["green"]},
                {"name": "Val Accuracy", "y": hist.get("val_accuracy", []), "color": PALETTE["yellow"]},
            ],
            "x_label": "Epoch",
            "y_label": "Accuracy",
        },
    ]

    if classical_models:
        names = ["Quantum VQC (PennyLane)"] + [m["name"] for m in classical_models]
        accs = [round(qml_result["metrics"]["test_accuracy"] * 100, 2)] + [
            round(m["accuracy"] * 100, 2) for m in classical_models
        ]
        charts.append({
            "id": "qml_vs_classical",
            "title": "Quantum VQC vs Classical Models (%)",
            "type": "bar",
            "x": names,
            "y": accs,
            "x_label": "Model",
            "y_label": "Test Accuracy (%)",
            "colors": [PALETTE["green"], PALETTE["pink"], PALETTE["orange"], PALETTE["yellow"]],
        })

    return charts


def build_qaoa_visualizations(qaoa_result: Dict[str, Any]) -> List[Dict[str, Any]]:
    """Create Plotly specs for QAOA energy convergence and sampled bitstring probabilities."""
    history = qaoa_result.get("iteration_history", [])
    counts = qaoa_result.get("counts", {})
    total = sum(counts.values()) or 1

    return [
        {
            "id": "qaoa_convergence",
            "title": "QAOA Expectation Energy Convergence",
            "type": "line",
            "x": [pt["iteration"] for pt in history],
            "series": [
                {"name": "Cost Hamiltonian <H_C>", "y": [pt["energy"] for pt in history], "color": PALETTE["pink"]}
            ],
            "x_label": "Optimizer Evaluation",
            "y_label": "Expectation Energy",
        },
        {
            "id": "qaoa_bitstrings",
            "title": "Sampled Candidate Bitstring Distribution (%)",
            "type": "bar",
            "x": list(counts.keys()),
            "y": [round((v / total) * 100, 2) for v in counts.values()],
            "x_label": "Candidate Solution Bitstring",
            "y_label": "Sample Probability (%)",
            "color": PALETTE["green"],
        },
    ]


def build_vqe_visualizations(vqe_result: Dict[str, Any]) -> List[Dict[str, Any]]:
    """Create Plotly specs for VQE energy convergence vs FCI/HF baselines."""
    conv = vqe_result.get("convergence", [])
    energies = vqe_result.get("energies", {})
    exact = energies.get("exact_fci_energy_hartree")
    hf = energies.get("hartree_fock_energy_hartree")
    iters = [pt["iteration"] for pt in conv]

    series = [
        {"name": "VQE Energy (Ha)", "y": [pt["energy"] for pt in conv], "color": PALETTE["green"]},
    ]
    if exact is not None and iters:
        series.append({"name": "Exact FCI Ground State", "y": [exact] * len(iters), "color": PALETTE["pink"], "dash": "dash"})
    if hf is not None and iters:
        series.append({"name": "Hartree-Fock Reference", "y": [hf] * len(iters), "color": PALETTE["yellow"], "dash": "dot"})

    charts: List[Dict[str, Any]] = [
        {
            "id": "vqe_convergence",
            "title": f"VQE Ground-State Energy Convergence ({vqe_result.get('molecule', '')})",
            "type": "line",
            "x": iters,
            "series": series,
            "x_label": "Optimizer Step",
            "y_label": "Energy (Hartree)",
        }
    ]

    pes = vqe_result.get("pes_curve") or []
    if pes:
        charts.append({
            "id": "vqe_pes",
            "title": "Molecular Dissociation Curve (Potential Energy Surface)",
            "type": "line",
            "x": [p["bond_length"] for p in pes],
            "series": [
                {"name": "VQE Energy", "y": [p["vqe_energy"] for p in pes], "color": PALETTE["green"]},
                {"name": "Exact FCI", "y": [p["exact_energy"] for p in pes], "color": PALETTE["pink"], "dash": "dash"},
                {"name": "Hartree-Fock", "y": [p["hf_energy"] for p in pes], "color": PALETTE["orange"], "dash": "dot"},
            ],
            "x_label": "Bond Length (Angstrom)",
            "y_label": "Energy (Hartree)",
        })

    return charts
