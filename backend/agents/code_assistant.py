"""Quantum Code Assistant Agent: generates, explains, debugs, and safely validates quantum code."""

import ast
import re
from typing import Any, Dict, List, Optional

from quantum.circuit_executor import execute_restricted_quantum_code
from services.llm_service import LLMService
from utils.validators import inspect_quantum_code_safety

QISKIT_TEMPLATES: Dict[str, str] = {
    "bell": '''from qiskit import QuantumCircuit
from qiskit_aer import AerSimulator

qc = QuantumCircuit(2, 2)
qc.h(0)
qc.cx(0, 1)
qc.measure([0, 1], [0, 1])

sim = AerSimulator()
counts = sim.run(qc, shots=1024).result().get_counts()
print("Bell State Counts:", counts)''',
    "ghz": '''from qiskit import QuantumCircuit
from qiskit_aer import AerSimulator

qc = QuantumCircuit(3, 3)
qc.h(0)
qc.cx(0, 1)
qc.cx(1, 2)
qc.measure([0, 1, 2], [0, 1, 2])

sim = AerSimulator()
counts = sim.run(qc, shots=1024).result().get_counts()
print("GHZ State Counts:", counts)''',
    "superposition": '''from qiskit import QuantumCircuit
from qiskit_aer import AerSimulator

qc = QuantumCircuit(3, 3)
qc.h([0, 1, 2])
qc.measure([0, 1, 2], [0, 1, 2])

sim = AerSimulator()
counts = sim.run(qc, shots=1024).result().get_counts()
print("Superposition Counts:", counts)''',
}

PENNYLANE_TEMPLATE = '''import pennylane as qml
import numpy as np

dev = qml.device("default.qubit", wires=2)

@qml.qnode(dev)
def variational_circuit(theta):
    qml.Hadamard(wires=0)
    qml.RY(theta, wires=1)
    qml.CNOT(wires=[0, 1])
    return qml.probs(wires=[0, 1])

probs = variational_circuit(np.pi / 4)
print("Measurement Probabilities:", probs)'''


def _static_debug_and_explain(code: str, framework: str) -> Dict[str, Any]:
    """Perform static AST & quantum-API bug detection and line-by-line explanation."""
    findings: List[str] = []
    suggestions: List[str] = []

    is_safe, safety_issues = inspect_quantum_code_safety(code)
    if not is_safe:
        findings.extend(safety_issues)

    # Check common Qiskit / PennyLane mistakes
    if "QuantumCircuit" in code and "measure" not in code and "Statevector" not in code:
        findings.append("No measurement operation detected; AerSimulator.get_counts() requires classical measurements.")
        suggestions.append("Add `qc.measure_all()` or `qc.measure(q, c)` before running on `AerSimulator`.")

    if "execute(" in code and "qiskit" in code.lower():
        findings.append("Legacy `qiskit.execute()` was removed in Qiskit 1.0+ / 2.x.")
        suggestions.append("Replace `execute(qc, backend)` with `AerSimulator().run(transpile(qc, sim), shots=1024)`.")

    if "Aer.get_backend" in code:
        findings.append("`Aer.get_backend('qasm_simulator')` is deprecated in modern Qiskit Aer.")
        suggestions.append("Use `from qiskit_aer import AerSimulator; sim = AerSimulator()`.")

    if "qml.device" in code and "@qml.qnode" not in code:
        findings.append("PennyLane device defined without `@qml.qnode(dev)` decorator.")
        suggestions.append("Decorate your quantum function with `@qml.qnode(dev)`.")

    # Syntax check
    try:
        ast.parse(code)
    except SyntaxError as exc:
        findings.append(f"Python SyntaxError on line {exc.lineno}: {exc.msg}")

    # Gate explanation extraction
    detected_gates = []
    for gate_pat, desc in [
        (r"\.h\(|Hadamard", "Hadamard (H): creates equal superposition."),
        (r"\.x\(|PauliX", "Pauli-X: quantum NOT bit-flip."),
        (r"\.y\(|PauliY", "Pauli-Y: bit + phase flip around Y-axis."),
        (r"\.z\(|PauliZ", "Pauli-Z: phase flip around Z-axis."),
        (r"\.cx\(|CNOT", "CNOT: two-qubit entangling gate."),
        (r"\.cz\(|CZ", "CZ: controlled-Z phase entangler."),
        (r"\.rx\(|\.ry\(|\.rz\(|qml\.R[XYZ]", "Parameterized rotation gate for variational tuning."),
    ]:
        if re.search(gate_pat, code):
            detected_gates.append(desc)

    explanation_parts = [f"Analyzed {framework.title()} snippet ({len(code.splitlines())} lines)."]
    if detected_gates:
        explanation_parts.append("Detected quantum operations:\n- " + "\n- ".join(detected_gates))
    if findings:
        explanation_parts.append("Issues found:\n- " + "\n- ".join(findings))
    else:
        explanation_parts.append("No syntax or common quantum-API errors detected.")
    if suggestions:
        explanation_parts.append("Recommended fixes:\n- " + "\n- ".join(suggestions))

    return {
        "safe": is_safe,
        "findings": findings,
        "suggestions": suggestions,
        "detected_gates": detected_gates,
        "explanation": "\n\n".join(explanation_parts),
    }


class QuantumCodeAssistant:
    """Specialized agent for MODULE E: Quantum Code Generation, Debugging & Restricted Execution."""

    name = "Quantum Code Assistant"

    def __init__(self, llm_service: Optional[LLMService] = None) -> None:
        self.llm = llm_service or LLMService()

    async def execute(self, params: Dict[str, Any]) -> Dict[str, Any]:
        action = params.get("action", "generate")
        framework = params.get("framework", "qiskit").lower()
        prompt = params.get("prompt") or ""
        code = params.get("code") or ""

        if action == "generate":
            generated = ""
            if framework == "pennylane":
                generated = PENNYLANE_TEMPLATE
            else:
                low = prompt.lower()
                if "ghz" in low:
                    generated = QISKIT_TEMPLATES["ghz"]
                elif "superposition" in low:
                    generated = QISKIT_TEMPLATES["superposition"]
                else:
                    generated = QISKIT_TEMPLATES["bell"]

            # Enhance with live LLM if available
            llm_resp = await self.llm.chat_completion([
                {"role": "system", "content": f"Generate clean, runnable Python {framework} 2.x code using AerSimulator or default.qubit. Output only code inside markdown ```python blocks."},
                {"role": "user", "content": prompt or f"Create an example {framework} quantum program."},
            ])
            if llm_resp["live_llm"] and llm_resp["content"]:
                match = re.search(r"```(?:python)?\s*([\s\S]*?)```", llm_resp["content"])
                candidate = match.group(1).strip() if match else llm_resp["content"].strip()
                is_safe, _ = inspect_quantum_code_safety(candidate)
                if is_safe:
                    generated = candidate

            sandbox_out = execute_restricted_quantum_code(generated, framework=framework)
            return {
                "agent": self.name,
                "status": "completed",
                "title": f"Generated {framework.title()} Quantum Code",
                "code": generated,
                "results": {"sandbox_execution": sandbox_out},
                "explanation": f"Generated and sandbox-verified {framework.title()} program for your request.",
            }

        # Explain / Debug / Validate & Execute
        target_code = code or prompt
        # Extract fenced code block if pasted inside markdown
        fenced = re.search(r"```(?:python)?\s*([\s\S]*?)```", target_code)
        if fenced:
            target_code = fenced.group(1).strip()

        analysis = _static_debug_and_explain(target_code, framework)
        sandbox_out = None
        if action in {"validate_execute", "debug"} and analysis["safe"] and not any("SyntaxError" in f for f in analysis["findings"]):
            sandbox_out = execute_restricted_quantum_code(target_code, framework=framework)

        explanation = analysis["explanation"]
        llm_resp = await self.llm.chat_completion([
            {"role": "system", "content": "You are a quantum computing code reviewer. Concisely explain the code, highlight any quantum bugs, and suggest fixes."},
            {"role": "user", "content": f"Action: {action}\nFramework: {framework}\nCode:\n```python\n{target_code}\n```"},
        ])
        if llm_resp["live_llm"] and llm_resp["content"]:
            explanation = llm_resp["content"]

        return {
            "agent": self.name,
            "status": "completed" if (sandbox_out is None or sandbox_out["status"] == "success") else "warning",
            "title": f"{framework.title()} Code {action.title()}",
            "code": target_code,
            "results": {
                "analysis": analysis,
                "sandbox_execution": sandbox_out,
            },
            "explanation": explanation,
        }
