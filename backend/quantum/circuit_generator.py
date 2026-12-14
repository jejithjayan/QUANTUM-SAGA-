"""Quantum circuit generation from natural language prompts, presets, or structured gate ops."""

import math
import re
from typing import Any, Dict, List, Optional, Tuple

from qiskit import QuantumCircuit

GATE_DESCRIPTIONS: Dict[str, str] = {
    "h": "Hadamard (H) creates an equal superposition |0> -> (|0>+|1>)/sqrt(2).",
    "x": "Pauli-X (NOT) flips the computational basis state |0> <-> |1>.",
    "y": "Pauli-Y rotates the qubit state by pi around the Y-axis with phase +/-i.",
    "z": "Pauli-Z flips the phase of |1> -> -|1> (rotation by pi around Z-axis).",
    "s": "Phase gate (S) applies a pi/2 phase shift to |1>.",
    "t": "T gate applies a pi/4 phase shift to |1>.",
    "cx": "CNOT (CX) flips target qubit if control qubit is |1>, creating entanglement.",
    "cz": "Controlled-Z (CZ) applies a Z phase flip to target when control is |1>.",
    "rx": "RX(theta) rotates the qubit state by angle theta around the X-axis.",
    "ry": "RY(theta) rotates the qubit state by angle theta around the Y-axis.",
    "rz": "RZ(theta) rotates the qubit phase by angle theta around the Z-axis.",
    "measure": "Measurement collapses the quantum state onto the classical computational basis {0, 1}.",
}


def detect_preset_from_prompt(prompt: str) -> Tuple[str, int]:
    """Infer circuit preset and qubit count from natural language."""
    text = prompt.lower()
    qubit_match = re.search(r"(\d+)\s*[- ]?\s*qubit", text)
    requested_qubits = int(qubit_match.group(1)) if qubit_match else None

    if "bell" in text or ("entangl" in text and (requested_qubits is None or requested_qubits == 2)):
        return "bell", requested_qubits or 2
    if "ghz" in text or "greenberger" in text:
        return "ghz", min(max(requested_qubits or 3, 2), 8)
    if "teleport" in text:
        return "teleportation", 3
    if "qft" in text or "fourier" in text:
        return "qft", min(max(requested_qubits or 3, 2), 5)
    if "grover" in text or "search" in text:
        return "grover_2qubit", 2
    if "deutsch" in text:
        return "deutsch_jozsa", min(max(requested_qubits or 3, 2), 5)
    if "superposition" in text or "hadamard" in text:
        return "superposition", min(max(requested_qubits or 2, 1), 8)
    if "phase" in text or "rotation" in text or "rx" in text or "ry" in text or "rz" in text:
        return "rotation_demo", min(max(requested_qubits or 2, 1), 6)
    return "custom_parsed", min(max(requested_qubits or 2, 1), 8)


def parse_natural_language_to_ops(prompt: str, default_qubits: Optional[int] = None) -> Tuple[str, int, List[Dict[str, Any]]]:
    """Convert natural language circuit request into structured gate operations."""
    preset, n_qubits = detect_preset_from_prompt(prompt)
    if default_qubits is not None:
        n_qubits = max(1, min(default_qubits, 10))

    text = prompt.lower()

    # Check if user explicitly asks for specific gates in sequence (e.g., "apply H on qubit 0, CNOT 0 to 1")
    explicit_ops: List[Dict[str, Any]] = []
    if preset == "custom_parsed":
        if "h" in re.findall(r"\b[a-z]+\b", text) or "hadamard" in text:
            for q in range(n_qubits):
                explicit_ops.append({"gate": "h", "targets": [q], "controls": [], "params": []})
        if "x" in re.findall(r"\b[a-z]+\b", text) or "pauli-x" in text or "not gate" in text:
            explicit_ops.append({"gate": "x", "targets": [0], "controls": [], "params": []})
        if "y" in re.findall(r"\b[a-z]+\b", text) or "pauli-y" in text:
            explicit_ops.append({"gate": "y", "targets": [min(1, n_qubits - 1)], "controls": [], "params": []})
        if "z" in re.findall(r"\b[a-z]+\b", text) or "pauli-z" in text:
            explicit_ops.append({"gate": "z", "targets": [0], "controls": [], "params": []})
        if ("cnot" in text or "cx" in text) and n_qubits >= 2:
            explicit_ops.append({"gate": "cx", "targets": [1], "controls": [0], "params": []})
        if "cz" in text and n_qubits >= 2:
            explicit_ops.append({"gate": "cz", "targets": [1], "controls": [0], "params": []})
        if explicit_ops:
            for q in range(n_qubits):
                explicit_ops.append({"gate": "measure", "targets": [q], "controls": [], "params": []})
            return "Custom Natural-Language Circuit", n_qubits, explicit_ops

    return get_preset_operations(preset, n_qubits)


def get_preset_operations(preset: str, num_qubits: int = 2) -> Tuple[str, int, List[Dict[str, Any]]]:
    """Return structured gate operations for well-known quantum circuit templates."""
    p = preset.lower().strip()
    n = max(1, min(num_qubits, 10))
    ops: List[Dict[str, Any]] = []

    if p == "bell":
        n = max(2, n)
        ops = [
            {"gate": "h", "targets": [0], "controls": [], "params": []},
            {"gate": "cx", "targets": [1], "controls": [0], "params": []},
            {"gate": "measure", "targets": [0], "controls": [], "params": []},
            {"gate": "measure", "targets": [1], "controls": [], "params": []},
        ]
        return "Bell State (|Phi+> Entanglement)", 2, ops

    if p == "ghz":
        n = max(3, n)
        ops.append({"gate": "h", "targets": [0], "controls": [], "params": []})
        for q in range(n - 1):
            ops.append({"gate": "cx", "targets": [q + 1], "controls": [q], "params": []})
        for q in range(n):
            ops.append({"gate": "measure", "targets": [q], "controls": [], "params": []})
        return f"{n}-Qubit GHZ Entangled State", n, ops

    if p == "superposition":
        for q in range(n):
            ops.append({"gate": "h", "targets": [q], "controls": [], "params": []})
        for q in range(n):
            ops.append({"gate": "measure", "targets": [q], "controls": [], "params": []})
        return f"{n}-Qubit Uniform Superposition", n, ops

    if p == "grover_2qubit":
        n = 2
        ops = [
            # Uniform superposition
            {"gate": "h", "targets": [0], "controls": [], "params": []},
            {"gate": "h", "targets": [1], "controls": [], "params": []},
            # Oracle marking |11>
            {"gate": "cz", "targets": [1], "controls": [0], "params": []},
            # Diffuser
            {"gate": "h", "targets": [0], "controls": [], "params": []},
            {"gate": "h", "targets": [1], "controls": [], "params": []},
            {"gate": "x", "targets": [0], "controls": [], "params": []},
            {"gate": "x", "targets": [1], "controls": [], "params": []},
            {"gate": "cz", "targets": [1], "controls": [0], "params": []},
            {"gate": "x", "targets": [0], "controls": [], "params": []},
            {"gate": "x", "targets": [1], "controls": [], "params": []},
            {"gate": "h", "targets": [0], "controls": [], "params": []},
            {"gate": "h", "targets": [1], "controls": [], "params": []},
            {"gate": "measure", "targets": [0], "controls": [], "params": []},
            {"gate": "measure", "targets": [1], "controls": [], "params": []},
        ]
        return "2-Qubit Grover Search (Target |11>)", 2, ops

    if p == "qft":
        n = min(max(n, 2), 5)
        ops.append({"gate": "x", "targets": [0], "controls": [], "params": []})
        for j in range(n):
            ops.append({"gate": "h", "targets": [j], "controls": [], "params": []})
            for k in range(j + 1, n):
                angle = round(math.pi / (2 ** (k - j)), 4)
                ops.append({"gate": "cz", "targets": [j], "controls": [k], "params": []})
                ops.append({"gate": "rz", "targets": [j], "controls": [], "params": [angle]})
        for q in range(n):
            ops.append({"gate": "measure", "targets": [q], "controls": [], "params": []})
        return f"{n}-Qubit Quantum Fourier Transform Demo", n, ops

    if p == "teleportation":
        ops = [
            # Prepare state on q0
            {"gate": "ry", "targets": [0], "controls": [], "params": [round(math.pi / 3, 4)]},
            # Create Bell pair between q1 and q2
            {"gate": "h", "targets": [1], "controls": [], "params": []},
            {"gate": "cx", "targets": [2], "controls": [1], "params": []},
            # Bell basis measurement gates
            {"gate": "cx", "targets": [1], "controls": [0], "params": []},
            {"gate": "h", "targets": [0], "controls": [], "params": []},
            # Deferred coherent corrections onto q2
            {"gate": "cx", "targets": [2], "controls": [1], "params": []},
            {"gate": "cz", "targets": [2], "controls": [0], "params": []},
            {"gate": "measure", "targets": [0], "controls": [], "params": []},
            {"gate": "measure", "targets": [1], "controls": [], "params": []},
            {"gate": "measure", "targets": [2], "controls": [], "params": []},
        ]
        return "Quantum Teleportation Protocol (Coherent Demo)", 3, ops

    if p == "deutsch_jozsa":
        n = min(max(n, 3), 5)
        ops.append({"gate": "x", "targets": [n - 1], "controls": [], "params": []})
        for q in range(n):
            ops.append({"gate": "h", "targets": [q], "controls": [], "params": []})
        # Balanced oracle using CNOTs
        for q in range(n - 1):
            ops.append({"gate": "cx", "targets": [n - 1], "controls": [q], "params": []})
        for q in range(n - 1):
            ops.append({"gate": "h", "targets": [q], "controls": [], "params": []})
        for q in range(n - 1):
            ops.append({"gate": "measure", "targets": [q], "controls": [], "params": []})
        return f"{n}-Qubit Deutsch-Jozsa Balanced Oracle", n, ops

    # Default rotation demo / fallback
    ops = [
        {"gate": "h", "targets": [0], "controls": [], "params": []},
        {"gate": "ry", "targets": [min(1, n - 1)], "controls": [], "params": [round(math.pi / 4, 4)]},
    ]
    if n >= 2:
        ops.append({"gate": "cx", "targets": [1], "controls": [0], "params": []})
    for q in range(n):
        ops.append({"gate": "measure", "targets": [q], "controls": [], "params": []})
    return "Parameterized Superposition & Rotation Circuit", n, ops


def build_qiskit_circuit(num_qubits: int, operations: List[Dict[str, Any]]) -> Tuple[QuantumCircuit, str, List[Dict[str, Any]]]:
    """Construct a Qiskit QuantumCircuit, Python source code, and gate-by-gate explanations."""
    qc = QuantumCircuit(num_qubits, num_qubits)
    code_lines = [
        "from qiskit import QuantumCircuit",
        "from qiskit_aer import AerSimulator",
        "import math",
        "",
        f"qc = QuantumCircuit({num_qubits}, {num_qubits})",
    ]

    has_measure = False
    gate_steps: List[Dict[str, Any]] = []
    timeline_layers: List[Dict[str, Any]] = []

    for idx, raw_op in enumerate(operations):
        op = raw_op if isinstance(raw_op, dict) else raw_op.model_dump()
        gate = op["gate"].lower()
        targets = op.get("targets", [])
        controls = op.get("controls", [])
        params = op.get("params", [])

        if gate == "h":
            t = targets[0]
            qc.h(t)
            code_lines.append(f"qc.h({t})")
        elif gate == "x":
            t = targets[0]
            qc.x(t)
            code_lines.append(f"qc.x({t})")
        elif gate == "y":
            t = targets[0]
            qc.y(t)
            code_lines.append(f"qc.y({t})")
        elif gate == "z":
            t = targets[0]
            qc.z(t)
            code_lines.append(f"qc.z({t})")
        elif gate == "s":
            t = targets[0]
            qc.s(t)
            code_lines.append(f"qc.s({t})")
        elif gate == "t":
            t = targets[0]
            qc.t(t)
            code_lines.append(f"qc.t({t})")
        elif gate == "cx":
            c = controls[0] if controls else targets[0]
            t = targets[0] if controls else targets[1]
            qc.cx(c, t)
            code_lines.append(f"qc.cx({c}, {t})")
        elif gate == "cz":
            c = controls[0] if controls else targets[0]
            t = targets[0] if controls else targets[1]
            qc.cz(c, t)
            code_lines.append(f"qc.cz({c}, {t})")
        elif gate == "rx":
            t = targets[0]
            theta = float(params[0]) if params else math.pi / 2
            qc.rx(theta, t)
            code_lines.append(f"qc.rx({round(theta, 4)}, {t})")
        elif gate == "ry":
            t = targets[0]
            theta = float(params[0]) if params else math.pi / 2
            qc.ry(theta, t)
            code_lines.append(f"qc.ry({round(theta, 4)}, {t})")
        elif gate == "rz":
            t = targets[0]
            theta = float(params[0]) if params else math.pi / 2
            qc.rz(theta, t)
            code_lines.append(f"qc.rz({round(theta, 4)}, {t})")
        elif gate == "measure":
            t = targets[0]
            qc.measure(t, t)
            code_lines.append(f"qc.measure({t}, {t})")
            has_measure = True
        elif gate == "barrier":
            qc.barrier()
            code_lines.append("qc.barrier()")

        gate_steps.append({
            "step": idx + 1,
            "gate": gate.upper(),
            "targets": targets,
            "controls": controls,
            "params": [round(float(p), 4) for p in params],
            "explanation": GATE_DESCRIPTIONS.get(gate, f"Applies {gate.upper()} operation."),
        })
        timeline_layers.append({
            "step": idx,
            "gate": gate.upper(),
            "targets": targets,
            "controls": controls,
            "params": [round(float(p), 4) for p in params],
        })

    if not has_measure:
        qc.measure_all(add_bits=False)
        for q in range(num_qubits):
            code_lines.append(f"qc.measure({q}, {q})")

    code_lines.extend([
        "",
        "simulator = AerSimulator()",
        "job = simulator.run(qc, shots=1024)",
        "counts = job.result().get_counts()",
        "print(counts)",
    ])

    return qc, "\n".join(code_lines), gate_steps
