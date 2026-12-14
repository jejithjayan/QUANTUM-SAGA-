"""Classical baseline algorithms for benchmarking Quantum ML, QAOA, and VQE."""

import itertools
import time
from typing import Any, Dict, List, Tuple

import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, confusion_matrix, f1_score
from sklearn.neural_network import MLPClassifier
from sklearn.svm import SVC


def run_classical_ml_baselines(
    X_train: np.ndarray,
    y_train: np.ndarray,
    X_test: np.ndarray,
    y_test: np.ndarray,
    epochs: int = 30,
) -> Dict[str, Any]:
    """Train classical MLP Neural Network, SVM, and Logistic Regression baselines."""
    models_out: List[Dict[str, Any]] = []

    # 1. Classical MLP (Neural Network)
    t0 = time.perf_counter()
    mlp = MLPClassifier(
        hidden_layer_sizes=(16, 8),
        max_iter=max(100, epochs * 8),
        random_state=42,
        early_stopping=False,
    )
    mlp.fit(X_train, y_train)
    mlp_time = (time.perf_counter() - t0) * 1000
    mlp_pred = mlp.predict(X_test)
    mlp_acc = float(accuracy_score(y_test, mlp_pred))
    mlp_f1 = float(f1_score(y_test, mlp_pred, zero_division=0))
    models_out.append({
        "name": "Classical Neural Network (MLP 16-8)",
        "accuracy": round(mlp_acc, 4),
        "f1_score": round(mlp_f1, 4),
        "train_time_ms": round(mlp_time, 2),
        "confusion_matrix": confusion_matrix(y_test, mlp_pred).tolist(),
        "loss_curve": [round(float(v), 5) for v in getattr(mlp, "loss_curve_", [])],
    })

    # 2. Classical RBF SVM
    t0 = time.perf_counter()
    svm = SVC(kernel="rbf", random_state=42)
    svm.fit(X_train, y_train)
    svm_time = (time.perf_counter() - t0) * 1000
    svm_pred = svm.predict(X_test)
    models_out.append({
        "name": "Classical SVM (RBF Kernel)",
        "accuracy": round(float(accuracy_score(y_test, svm_pred)), 4),
        "f1_score": round(float(f1_score(y_test, svm_pred, zero_division=0)), 4),
        "train_time_ms": round(svm_time, 2),
        "confusion_matrix": confusion_matrix(y_test, svm_pred).tolist(),
    })

    # 3. Logistic Regression
    t0 = time.perf_counter()
    lr = LogisticRegression(random_state=42, max_iter=500)
    lr.fit(X_train, y_train)
    lr_time = (time.perf_counter() - t0) * 1000
    lr_pred = lr.predict(X_test)
    models_out.append({
        "name": "Logistic Regression",
        "accuracy": round(float(accuracy_score(y_test, lr_pred)), 4),
        "f1_score": round(float(f1_score(y_test, lr_pred, zero_division=0)), 4),
        "train_time_ms": round(lr_time, 2),
        "confusion_matrix": confusion_matrix(y_test, lr_pred).tolist(),
    })

    best = max(models_out, key=lambda m: m["accuracy"])
    return {
        "models": models_out,
        "best_classical_model": best["name"],
        "best_classical_accuracy": best["accuracy"],
    }


def classical_maxcut_exact(
    num_nodes: int,
    edges: List[Tuple[int, int, float]],
) -> Dict[str, Any]:
    """Solve Max-Cut exactly by brute-force enumeration (for <= 12 nodes)."""
    t0 = time.perf_counter()
    best_cut = -float("inf")
    best_bits = "0" * num_nodes
    all_solutions: List[Tuple[str, float]] = []

    for state in range(1 << num_nodes):
        bits = format(state, f"0{num_nodes}b")
        cut_val = 0.0
        for u, v, w in edges:
            if bits[u] != bits[v]:
                cut_val += w
        all_solutions.append((bits, cut_val))
        if cut_val > best_cut:
            best_cut = cut_val
            best_bits = bits

    elapsed_ms = (time.perf_counter() - t0) * 1000
    optimal_bitstrings = [b for b, c in all_solutions if abs(c - best_cut) < 1e-9]
    return {
        "method": "Exact Brute-Force Enumeration",
        "optimal_bitstring": best_bits,
        "all_optimal_bitstrings": optimal_bitstrings[:6],
        "optimal_value": round(float(best_cut), 4),
        "runtime_ms": round(elapsed_ms, 3),
    }


def classical_scheduling_exact(durations: List[float]) -> Dict[str, Any]:
    """Solve 2-machine makespan minimization exactly."""
    t0 = time.perf_counter()
    n = len(durations)
    best_diff = float("inf")
    best_bits = "0" * n
    best_makespan = float("inf")

    for state in range(1 << n):
        bits = format(state, f"0{n}b")
        m0 = sum(durations[i] for i in range(n) if bits[i] == "0")
        m1 = sum(durations[i] for i in range(n) if bits[i] == "1")
        makespan = max(m0, m1)
        diff = abs(m0 - m1)
        if makespan < best_makespan or (abs(makespan - best_makespan) < 1e-9 and diff < best_diff):
            best_makespan = makespan
            best_diff = diff
            best_bits = bits

    elapsed_ms = (time.perf_counter() - t0) * 1000
    return {
        "method": "Exact Partition Search",
        "optimal_bitstring": best_bits,
        "optimal_makespan": round(float(best_makespan), 4),
        "imbalance": round(float(best_diff), 4),
        "runtime_ms": round(elapsed_ms, 3),
    }


def classical_tsp_exact(dist_matrix: np.ndarray) -> Dict[str, Any]:
    """Solve small TSP exactly by checking permutations starting at node 0."""
    t0 = time.perf_counter()
    n = dist_matrix.shape[0]
    best_cost = float("inf")
    best_tour: List[int] = []

    for perm in itertools.permutations(range(1, n)):
        tour = [0] + list(perm)
        cost = sum(dist_matrix[tour[i], tour[(i + 1) % n]] for i in range(n))
        if cost < best_cost:
            best_cost = float(cost)
            best_tour = tour

    elapsed_ms = (time.perf_counter() - t0) * 1000
    return {
        "method": "Exact Permutation Solver",
        "optimal_tour": best_tour + [best_tour[0]],
        "optimal_cost": round(best_cost, 4),
        "runtime_ms": round(elapsed_ms, 3),
    }


def classical_exact_ground_state(hamiltonian_matrix: np.ndarray) -> Dict[str, Any]:
    """Compute exact ground-state and excited-state energies via diagonalization (FCI)."""
    t0 = time.perf_counter()
    eigenvalues = np.linalg.eigvalsh(hamiltonian_matrix)
    eigenvalues_sorted = np.sort(np.real(eigenvalues))
    elapsed_ms = (time.perf_counter() - t0) * 1000
    return {
        "method": "Exact Matrix Diagonalization (FCI)",
        "ground_state_energy": round(float(eigenvalues_sorted[0]), 6),
        "all_eigenvalues": [round(float(v), 6) for v in eigenvalues_sorted[:6]],
        "runtime_ms": round(elapsed_ms, 3),
    }
