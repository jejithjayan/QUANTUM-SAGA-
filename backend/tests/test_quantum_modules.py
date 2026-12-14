"""Automated unit tests for QuantumSage quantum modules, sandbox, and intent routing."""

import asyncio
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from agents.intent_agent import IntentAgent
from agents.orchestrator import QuantumSageOrchestrator
from quantum.circuit_executor import execute_qiskit_circuit, execute_restricted_quantum_code
from quantum.circuit_generator import build_qiskit_circuit, parse_natural_language_to_ops
from quantum.qaoa_optimizer import run_qaoa_optimization
from quantum.quantum_ml import train_vqc_classifier
from quantum.vqe_simulator import run_vqe_simulation
from utils.validators import inspect_quantum_code_safety


def test_bell_state_circuit_execution():
    title, n_qubits, ops = parse_natural_language_to_ops("Create a Bell state using two qubits.")
    assert n_qubits == 2
    qc, code, steps = build_qiskit_circuit(n_qubits, ops)
    assert "qc.h(0)" in code
    assert "qc.cx(0, 1)" in code
    res = execute_qiskit_circuit(qc, shots=512, seed=42)
    counts = res["counts"]
    assert sum(counts.values()) == 512
    # Bell state |Phi+> produces only 00 and 11
    assert set(counts.keys()).issubset({"00", "11"})
    assert counts.get("00", 0) > 150
    assert counts.get("11", 0) > 150


def test_sandbox_blocks_unsafe_code_and_runs_safe_code():
    safe, issues = inspect_quantum_code_safety("import os\nos.system('dir')")
    assert not safe
    assert any("os" in i for i in issues)

    safe_code = """
from qiskit import QuantumCircuit
from qiskit_aer import AerSimulator
qc = QuantumCircuit(1, 1)
qc.h(0)
qc.measure(0, 0)
counts = AerSimulator().run(qc, shots=100).result().get_counts()
"""
    out = execute_restricted_quantum_code(safe_code)
    assert out["status"] == "success"
    assert sum(out["counts"].values()) == 100


def test_qml_vqc_training_and_classical_comparison():
    res = train_vqc_classifier(dataset_name="moons", num_qubits=2, num_layers=1, epochs=6, compare_classical=True)
    assert len(res["training_history"]["epochs"]) == 6
    assert 0.0 <= res["metrics"]["test_accuracy"] <= 1.0
    assert res["classical_comparison"] is not None
    assert len(res["classical_comparison"]["models"]) == 3


def test_qaoa_maxcut_and_scheduling():
    maxcut = run_qaoa_optimization(problem_type="maxcut", num_nodes=4, reps=1, shots=512, maxiter=25)
    assert maxcut["solution"]["approximation_ratio"] > 0.4
    assert len(maxcut["iteration_history"]) > 0

    sched = run_qaoa_optimization(problem_type="scheduling", reps=1, shots=256, maxiter=20)
    assert "machine_0_tasks" in sched["solution"]


def test_vqe_h2_ground_state_energy():
    vqe = run_vqe_simulation(molecule="H2", bond_length=0.735, ansatz="RealAmplitudes", maxiter=40, reps=1)
    e_vqe = vqe["energies"]["vqe_energy_hartree"]
    e_exact = vqe["energies"]["exact_fci_energy_hartree"]
    assert abs(e_vqe - e_exact) < 0.08
    assert len(vqe["convergence"]) > 0


def test_intent_routing_and_orchestrator():
    agent = IntentAgent()

    async def run_checks():
        c1 = await agent.classify("Generate a Bell state.")
        assert c1.intent == "QUANTUM_CIRCUIT"

        c2 = await agent.classify("Solve a 4-node Max-Cut problem using QAOA.")
        assert c2.intent == "QAOA_OPTIMIZATION"

        c3 = await agent.classify("Explain the VQE algorithm.")
        assert c3.intent == "GENERAL_QUESTION"

        c4 = await agent.classify("Compare a classical neural network with a quantum classifier.")
        assert c4.intent == "QUANTUM_ML"

        orch = QuantumSageOrchestrator()
        resp = await orch.process_request("Generate a Bell state.")
        assert resp["execution_status"] == "completed"
        assert resp["results"]["counts"] is not None
        assert len(resp["visualizations"]) == 2

        # Normal conversation & multi-turn memory
        greet = await orch.process_request("Hi, my name is Alex!")
        assert greet["intent"] == "GENERAL_QUESTION"
        assert "Alex" in greet["content"]

        # Math solver: quadratic equation, derivative, arithmetic
        quad = await orch.process_request("Solve x^2 - 5x + 6 = 0")
        assert quad["intent"] == "MATH_SOLVER"
        assert "2" in quad["results"]["answer"] and "3" in quad["results"]["answer"]

        deriv = await orch.process_request("Derivative of x^3 + 2x")
        assert deriv["intent"] == "MATH_SOLVER"
        assert "3*x**2 + 2" in deriv["results"]["answer"]

        arith = await orch.process_request("What is 25 * 4 + 10?")
        assert arith["intent"] == "MATH_SOLVER"
        assert arith["results"]["answer"] == "110"

    asyncio.run(run_checks())
