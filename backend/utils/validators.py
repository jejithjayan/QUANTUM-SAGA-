"""Input validation and restricted quantum code safety checks."""

import ast
import re
from typing import List, Set, Tuple

ALLOWED_GATES: Set[str] = {"h", "x", "y", "z", "cx", "cz", "rx", "ry", "rz", "measure", "barrier", "s", "t"}

FORBIDDEN_IMPORTS: Set[str] = {
    "os", "sys", "subprocess", "shutil", "socket", "http", "urllib", "requests",
    "httpx", "pathlib", "importlib", "ctypes", "pickle", "marshal", "pty",
    "multiprocessing", "threading", "builtins", "io",
}

FORBIDDEN_CALLS: Set[str] = {
    "eval", "exec", "compile", "open", "__import__", "getattr", "setattr",
    "delattr", "globals", "locals", "vars", "breakpoint", "input",
}


def validate_gate_operations(operations: list, num_qubits: int) -> Tuple[bool, str]:
    """Validate gate names and qubit indices before building a circuit."""
    for idx, op in enumerate(operations):
        gate = op.gate.lower() if hasattr(op, "gate") else str(op.get("gate", "")).lower()
        targets = op.targets if hasattr(op, "targets") else op.get("targets", [])
        controls = op.controls if hasattr(op, "controls") else op.get("controls", [])
        params = op.params if hasattr(op, "params") else op.get("params", [])

        if gate not in ALLOWED_GATES:
            return False, f"Operation #{idx + 1}: unsupported gate '{gate}'."
        if not targets:
            return False, f"Operation #{idx + 1}: gate '{gate}' requires at least one target qubit."

        all_qubits = list(targets) + list(controls)
        for q in all_qubits:
            if not isinstance(q, int) or q < 0 or q >= num_qubits:
                return False, f"Operation #{idx + 1}: qubit index {q} out of range [0, {num_qubits - 1}]."

        if len(set(all_qubits)) != len(all_qubits):
            return False, f"Operation #{idx + 1}: control and target qubits must be distinct."

        if gate in {"cx", "cz"} and len(controls) != 1 and len(targets) != 2:
            if len(controls) + len(targets) != 2:
                return False, f"Operation #{idx + 1}: two-qubit gate '{gate}' requires 1 control and 1 target."

        if gate in {"rx", "ry", "rz"} and len(params) < 1:
            return False, f"Operation #{idx + 1}: rotation gate '{gate}' requires an angle parameter."

    return True, "Valid"


def inspect_quantum_code_safety(code: str) -> Tuple[bool, List[str]]:
    """Static AST inspection of user/AI quantum code to prevent unsafe execution."""
    issues: List[str] = []
    if not code or not code.strip():
        return False, ["Code snippet is empty."]

    if len(code) > 20000:
        return False, ["Code snippet exceeds 20,000 character limit."]

    try:
        tree = ast.parse(code)
    except SyntaxError as exc:
        return False, [f"SyntaxError at line {exc.lineno}: {exc.msg}"]

    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            for alias in node.names:
                root_pkg = alias.name.split(".")[0]
                if root_pkg in FORBIDDEN_IMPORTS:
                    issues.append(f"Forbidden import '{alias.name}' blocked by sandbox policy.")
        elif isinstance(node, ast.ImportFrom):
            if node.module:
                root_pkg = node.module.split(".")[0]
                if root_pkg in FORBIDDEN_IMPORTS:
                    issues.append(f"Forbidden import from '{node.module}' blocked by sandbox policy.")
        elif isinstance(node, ast.Call):
            if isinstance(node.func, ast.Name) and node.func.id in FORBIDDEN_CALLS:
                issues.append(f"Restricted built-in call '{node.func.id}()' is not allowed.")
        elif isinstance(node, ast.Attribute):
            if node.attr.startswith("__") and node.attr.endswith("__"):
                issues.append(f"Dunder attribute access '{node.attr}' is restricted.")

    if re.search(r"\bwhile\s+True\b", code):
        issues.append("Unbounded 'while True' loops are not permitted in the quantum sandbox.")

    return len(issues) == 0, issues
