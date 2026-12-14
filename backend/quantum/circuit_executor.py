"""Quantum circuit execution on Qiskit AerSimulator and restricted code sandbox."""

import io
import math
import time
import traceback
from contextlib import redirect_stdout
from typing import Any, Dict, List

import numpy as np
from qiskit import QuantumCircuit, transpile
from qiskit.quantum_info import Statevector
from qiskit_aer import AerSimulator

from utils.validators import inspect_quantum_code_safety


def execute_qiskit_circuit(
    qc: QuantumCircuit,
    shots: int = 1024,
    seed: int = 42,
) -> Dict[str, Any]:
    """Execute a QuantumCircuit on Qiskit AerSimulator and return counts, probabilities, and diagram."""
    t0 = time.perf_counter()
    simulator = AerSimulator()
    compiled = transpile(qc, simulator)
    job = simulator.run(compiled, shots=shots, seed_simulator=seed)
    result = job.result()
    raw_counts = result.get_counts()

    # Normalize bitstring formatting (Qiskit uses little-endian q_{n-1}...q_0; keep standard display)
    total_shots = sum(raw_counts.values()) or shots
    sorted_counts = dict(sorted(raw_counts.items(), key=lambda kv: kv[1], reverse=True))
    probabilities = {state: round(cnt / total_shots, 6) for state, cnt in sorted_counts.items()}

    # Compute ideal statevector probabilities on measurement-free circuit
    ideal_probabilities: Dict[str, float] = {}
    statevector_amplitudes: List[Dict[str, Any]] = []
    try:
        qc_no_meas = qc.remove_final_measurements(inplace=False)
        sv = Statevector.from_instruction(qc_no_meas)
        probs_dict = sv.probabilities_dict()
        ideal_probabilities = {k: round(float(v), 6) for k, v in probs_dict.items() if v > 1e-6}
        if qc_no_meas.num_qubits <= 4:
            n_q = qc_no_meas.num_qubits
            for idx, amp in enumerate(sv.data):
                prob = float(abs(amp) ** 2)
                if prob > 1e-6 or n_q <= 3:
                    statevector_amplitudes.append({
                        "state": format(idx, f"0{n_q}b"),
                        "real": round(float(np.real(amp)), 4),
                        "imag": round(float(np.imag(amp)), 4),
                        "probability": round(prob, 4),
                    })
    except Exception:
        ideal_probabilities = probabilities

    elapsed_ms = (time.perf_counter() - t0) * 1000
    ascii_diagram = str(qc.draw(output="text", fold=120))
    ops_count = {str(k): int(v) for k, v in qc.count_ops().items()}

    return {
        "backend": "Qiskit AerSimulator",
        "shots": int(total_shots),
        "num_qubits": int(qc.num_qubits),
        "circuit_depth": int(qc.depth()),
        "gate_counts": ops_count,
        "counts": sorted_counts,
        "probabilities": probabilities,
        "ideal_probabilities": ideal_probabilities,
        "statevector": statevector_amplitudes,
        "ascii_diagram": ascii_diagram,
        "execution_time_ms": round(elapsed_ms, 2),
    }


def execute_restricted_quantum_code(code: str, framework: str = "qiskit") -> Dict[str, Any]:
    """Validate via AST sandbox and execute safe Qiskit/PennyLane snippets in a restricted namespace."""
    is_safe, issues = inspect_quantum_code_safety(code)
    if not is_safe:
        return {
            "status": "blocked",
            "safe": False,
            "issues": issues,
            "stdout": "",
            "counts": None,
            "ascii_diagram": None,
        }

    # Build strictly allowlisted namespace
    import pennylane as qml
    import torch

    safe_builtins = {
        "abs": abs,
        "all": all,
        "any": any,
        "bool": bool,
        "dict": dict,
        "enumerate": enumerate,
        "float": float,
        "int": int,
        "len": len,
        "list": list,
        "max": max,
        "min": min,
        "pow": pow,
        "print": print,
        "range": range,
        "round": round,
        "set": set,
        "sorted": sorted,
        "str": str,
        "sum": sum,
        "tuple": tuple,
        "zip": zip,
    }

    def restricted_import(name, globals=None, locals=None, fromlist=(), level=0):
        allowed_roots = {"qiskit", "qiskit_aer", "pennylane", "numpy", "math", "torch"}
        root = name.split(".")[0]
        if root not in allowed_roots:
            raise ImportError(f"Module '{name}' is not permitted in the restricted sandbox.")
        return __import__(name, globals, locals, fromlist, level)

    safe_builtins["__import__"] = restricted_import

    namespace: Dict[str, Any] = {
        "__builtins__": safe_builtins,
        "QuantumCircuit": QuantumCircuit,
        "AerSimulator": AerSimulator,
        "Statevector": Statevector,
        "qml": qml,
        "np": np,
        "math": math,
        "torch": torch,
    }

    stdout_buf = io.StringIO()
    t0 = time.perf_counter()
    try:
        with redirect_stdout(stdout_buf):
            exec(compile(code, "<quantumsage_sandbox>", "exec"), namespace, namespace)
    except Exception:
        return {
            "status": "error",
            "safe": True,
            "issues": [traceback.format_exc(limit=4)],
            "stdout": stdout_buf.getvalue(),
            "counts": None,
            "ascii_diagram": None,
            "execution_time_ms": round((time.perf_counter() - t0) * 1000, 2),
        }

    elapsed_ms = (time.perf_counter() - t0) * 1000
    # Inspect namespace for QuantumCircuit or counts
    counts = namespace.get("counts")
    if not isinstance(counts, dict):
        counts = None
    ascii_diagram = None
    qc_obj = namespace.get("qc") or namespace.get("circuit")
    if isinstance(qc_obj, QuantumCircuit):
        ascii_diagram = str(qc_obj.draw(output="text", fold=120))
        if counts is None:
            sim_out = execute_qiskit_circuit(qc_obj, shots=1024)
            counts = sim_out["counts"]

    return {
        "status": "success",
        "safe": True,
        "issues": [],
        "stdout": stdout_buf.getvalue(),
        "counts": counts,
        "ascii_diagram": ascii_diagram,
        "execution_time_ms": round(elapsed_ms, 2),
    }
