"""Variational Quantum Classifier (VQC) implemented with PennyLane and PyTorch."""

import io
import time
from typing import Any, Dict, List, Optional, Tuple

import numpy as np
import pandas as pd
import pennylane as qml
import torch
import torch.nn as nn
from sklearn.datasets import load_iris, load_wine, make_circles, make_moons
from sklearn.decomposition import PCA
from sklearn.impute import SimpleImputer
from sklearn.metrics import accuracy_score, confusion_matrix, f1_score, precision_score, recall_score
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import LabelEncoder, MinMaxScaler, StandardScaler

from quantum.classical_baseline import run_classical_ml_baselines


def load_and_preprocess_dataset(
    dataset_name: str = "moons",
    csv_content: Optional[str] = None,
    feature_columns: Optional[List[str]] = None,
    target_column: Optional[str] = None,
    num_qubits: int = 2,
    test_size: float = 0.25,
    scaler_type: str = "minmax",
) -> Dict[str, Any]:
    """Load built-in or uploaded CSV dataset, scale features, and reduce to num_qubits."""
    if csv_content and csv_content.strip():
        df = pd.read_csv(io.StringIO(csv_content.strip()))
        if df.shape[0] < 12:
            raise ValueError("Uploaded CSV must contain at least 12 rows for train/test splitting.")
        if df.shape[1] < 2:
            raise ValueError("Uploaded CSV must contain at least 1 feature column and 1 target column.")

        target_col = target_column if (target_column and target_column in df.columns) else df.columns[-1]
        if feature_columns:
            valid_feats = [c for c in feature_columns if c in df.columns and c != target_col]
            if not valid_feats:
                raise ValueError("None of the selected feature columns were found in the dataset.")
            feat_cols = valid_feats
        else:
            feat_cols = [c for c in df.columns if c != target_col]

        X_df = df[feat_cols].apply(pd.to_numeric, errors="coerce")
        y_raw = df[target_col].values
        source_label = "Uploaded CSV Dataset"
    else:
        name = dataset_name.lower().strip()
        if name == "circles":
            X_raw, y_raw = make_circles(n_samples=120, noise=0.12, factor=0.45, random_state=42)
            feat_cols = ["x1", "x2"]
            source_label = "Concentric Circles (Quantum Feature Space)"
        elif name == "iris_binary":
            iris = load_iris()
            mask = iris.target < 2
            X_raw = iris.data[mask]
            y_raw = iris.target[mask]
            feat_cols = list(iris.feature_names)
            source_label = "Iris Binary (Setosa vs Versicolor)"
        elif name == "wine_binary":
            wine = load_wine()
            mask = wine.target < 2
            X_raw = wine.data[mask]
            y_raw = wine.target[mask]
            feat_cols = list(wine.feature_names)
            source_label = "Wine Binary (Class 0 vs Class 1)"
        else:
            X_raw, y_raw = make_moons(n_samples=120, noise=0.14, random_state=42)
            feat_cols = ["feature_1", "feature_2"]
            source_label = "Two Moons Non-Linear Dataset"

        X_df = pd.DataFrame(X_raw, columns=feat_cols)

    # Encode labels to binary {0, 1}
    le = LabelEncoder()
    y_encoded = le.fit_transform(y_raw)
    unique_classes = np.unique(y_encoded)
    if len(unique_classes) > 2:
        # Binarize class 0 vs rest for clean VQC binary classification
        y_encoded = (y_encoded == unique_classes[0]).astype(int)
        class_names = [f"Class {le.inverse_transform([unique_classes[0]])[0]}", "Other Classes"]
    else:
        class_names = [str(c) for c in le.classes_]

    # Impute missing numeric values
    imputer = SimpleImputer(strategy="median")
    X_clean = imputer.fit_transform(X_df.values)

    # Preview rows before scaling/PCA
    preview_rows = []
    for idx in range(min(8, len(X_clean))):
        row_dict = {feat_cols[j]: round(float(X_clean[idx, j]), 4) for j in range(min(len(feat_cols), 6))}
        row_dict["target"] = int(y_encoded[idx])
        preview_rows.append(row_dict)

    # Split train/test
    stratify = y_encoded if np.min(np.bincount(y_encoded)) >= 2 else None
    X_train, X_test, y_train, y_test = train_test_split(
        X_clean, y_encoded, test_size=test_size, random_state=42, stratify=stratify
    )

    # Scale features
    scaler = StandardScaler() if scaler_type == "standard" else MinMaxScaler(feature_range=(0.0, np.pi))
    X_train_scaled = scaler.fit_transform(X_train)
    X_test_scaled = scaler.transform(X_test)

    # Match dimension to num_qubits
    n_features = X_train_scaled.shape[1]
    reduction_note = "Direct qubit mapping"
    if n_features > num_qubits:
        pca = PCA(n_components=num_qubits, random_state=42)
        X_train_q = pca.fit_transform(X_train_scaled)
        X_test_q = pca.transform(X_test_scaled)
        angle_scaler = MinMaxScaler(feature_range=(0.0, np.pi))
        X_train_q = angle_scaler.fit_transform(X_train_q)
        X_test_q = angle_scaler.transform(X_test_q)
        reduction_note = f"PCA reduced {n_features} features -> {num_qubits} qubits"
    elif n_features < num_qubits:
        # Tile/pad features cyclically for higher-qubit expressive encoding
        pad_cols = [X_train_scaled[:, i % n_features] for i in range(num_qubits)]
        X_train_q = np.column_stack(pad_cols)
        pad_test = [X_test_scaled[:, i % n_features] for i in range(num_qubits)]
        X_test_q = np.column_stack(pad_test)
        reduction_note = f"Cyclic feature re-uploading ({n_features} features -> {num_qubits} qubits)"
    else:
        if scaler_type == "standard":
            angle_scaler = MinMaxScaler(feature_range=(0.0, np.pi))
            X_train_q = angle_scaler.fit_transform(X_train_scaled)
            X_test_q = angle_scaler.transform(X_test_scaled)
        else:
            X_train_q = X_train_scaled
            X_test_q = X_test_scaled

    return {
        "source_label": source_label,
        "feature_columns": feat_cols,
        "class_names": class_names,
        "num_samples": int(len(X_clean)),
        "train_samples": int(len(X_train_q)),
        "test_samples": int(len(X_test_q)),
        "reduction_note": reduction_note,
        "preview_rows": preview_rows,
        "X_train": X_train_q,
        "X_test": X_test_q,
        "y_train": y_train,
        "y_test": y_test,
    }


def train_vqc_classifier(
    dataset_name: str = "moons",
    csv_content: Optional[str] = None,
    feature_columns: Optional[List[str]] = None,
    target_column: Optional[str] = None,
    num_qubits: int = 2,
    num_layers: int = 2,
    epochs: int = 25,
    learning_rate: float = 0.1,
    test_size: float = 0.25,
    scaler: str = "minmax",
    compare_classical: bool = True,
) -> Dict[str, Any]:
    """Train a real PennyLane + PyTorch Variational Quantum Classifier and benchmark it."""
    torch.manual_seed(42)
    np.random.seed(42)

    data = load_and_preprocess_dataset(
        dataset_name=dataset_name,
        csv_content=csv_content,
        feature_columns=feature_columns,
        target_column=target_column,
        num_qubits=num_qubits,
        test_size=test_size,
        scaler_type=scaler,
    )

    X_train = data["X_train"]
    X_test = data["X_test"]
    y_train = data["y_train"]
    y_test = data["y_test"]

    # Cap training batch size if dataset is very large to stay well within timeout
    max_train = min(len(X_train), 140)
    X_train_sub = X_train[:max_train]
    y_train_sub = y_train[:max_train]

    dev = qml.device("default.qubit", wires=num_qubits)

    @qml.qnode(dev, interface="torch")
    def quantum_circuit(inputs, weights):
        qml.AngleEmbedding(inputs, wires=range(num_qubits), rotation="Y")
        qml.StronglyEntanglingLayers(weights, wires=range(num_qubits))
        return qml.expval(qml.PauliZ(0))

    class HybridVQC(nn.Module):
        def __init__(self, n_layers: int, n_qubits: int):
            super().__init__()
            weight_shapes = {"weights": (n_layers, n_qubits, 3)}
            self.qlayer = qml.qnn.TorchLayer(quantum_circuit, weight_shapes)
            self.bias = nn.Parameter(torch.zeros(1))
            self.scale = nn.Parameter(torch.tensor(3.0))

        def forward(self, x):
            expval = self.qlayer(x)
            return self.scale * expval + self.bias

    model = HybridVQC(num_layers, num_qubits)
    optimizer = torch.optim.Adam(model.parameters(), lr=learning_rate)
    criterion = nn.BCEWithLogitsLoss()

    X_tr_t = torch.tensor(X_train_sub, dtype=torch.float32)
    y_tr_t = torch.tensor(y_train_sub, dtype=torch.float32)
    X_te_t = torch.tensor(X_test, dtype=torch.float32)
    y_te_t = torch.tensor(y_test, dtype=torch.float32)

    history_epochs: List[int] = []
    train_losses: List[float] = []
    val_losses: List[float] = []
    train_accs: List[float] = []
    val_accs: List[float] = []

    t_start = time.perf_counter()
    for epoch in range(1, epochs + 1):
        model.train()
        optimizer.zero_grad()
        logits = model(X_tr_t)
        loss = criterion(logits, y_tr_t)
        loss.backward()
        optimizer.step()

        model.eval()
        with torch.no_grad():
            tr_preds = (torch.sigmoid(logits) >= 0.5).float()
            tr_acc = float((tr_preds == y_tr_t).float().mean().item())

            te_logits = model(X_te_t)
            te_loss = float(criterion(te_logits, y_te_t).item())
            te_preds = (torch.sigmoid(te_logits) >= 0.5).float()
            te_acc = float((te_preds == y_te_t).float().mean().item())

        history_epochs.append(epoch)
        train_losses.append(round(float(loss.item()), 5))
        val_losses.append(round(te_loss, 5))
        train_accs.append(round(tr_acc, 4))
        val_accs.append(round(te_acc, 4))

    q_train_time_ms = (time.perf_counter() - t_start) * 1000

    model.eval()
    with torch.no_grad():
        final_probs = torch.sigmoid(model(X_te_t)).numpy()
        final_preds = (final_probs >= 0.5).astype(int)

    cm = confusion_matrix(y_test, final_preds).tolist()
    test_acc = float(accuracy_score(y_test, final_preds))
    prec = float(precision_score(y_test, final_preds, zero_division=0))
    rec = float(recall_score(y_test, final_preds, zero_division=0))
    f1 = float(f1_score(y_test, final_preds, zero_division=0))

    # Draw circuit text representation via PennyLane
    sample_x = np.zeros(num_qubits)
    sample_w = np.zeros((num_layers, num_qubits, 3))
    try:
        circuit_diagram = qml.draw(quantum_circuit, level="device")(sample_x, sample_w)
    except Exception:
        circuit_diagram = qml.draw(quantum_circuit)(sample_x, sample_w)

    classical_comparison = None
    if compare_classical:
        classical_comparison = run_classical_ml_baselines(
            X_train_sub, y_train_sub, X_test, y_test, epochs=epochs
        )

    generated_code = f'''import pennylane as qml
import torch
import torch.nn as nn

num_qubits = {num_qubits}
num_layers = {num_layers}
dev = qml.device("default.qubit", wires=num_qubits)

@qml.qnode(dev, interface="torch")
def quantum_circuit(inputs, weights):
    qml.AngleEmbedding(inputs, wires=range(num_qubits), rotation="Y")
    qml.StronglyEntanglingLayers(weights, wires=range(num_qubits))
    return qml.expval(qml.PauliZ(0))

class VariationalQuantumClassifier(nn.Module):
    def __init__(self):
        super().__init__()
        self.qlayer = qml.qnn.TorchLayer(
            quantum_circuit, {{"weights": (num_layers, num_qubits, 3)}}
        )
        self.scale = nn.Parameter(torch.tensor(3.0))
        self.bias = nn.Parameter(torch.zeros(1))

    def forward(self, x):
        return self.scale * self.qlayer(x) + self.bias
'''

    return {
        "dataset_info": {
            "source_label": data["source_label"],
            "feature_columns": data["feature_columns"],
            "class_names": data["class_names"],
            "num_samples": data["num_samples"],
            "train_samples": int(len(X_train_sub)),
            "test_samples": data["test_samples"],
            "reduction_note": data["reduction_note"],
            "preview_rows": data["preview_rows"],
        },
        "model_config": {
            "framework": "PennyLane + PyTorch",
            "device": "default.qubit",
            "encoding": "AngleEmbedding (RY)",
            "ansatz": "StronglyEntanglingLayers",
            "num_qubits": num_qubits,
            "num_layers": num_layers,
            "trainable_parameters": int(num_layers * num_qubits * 3 + 2),
            "epochs": epochs,
            "learning_rate": learning_rate,
        },
        "metrics": {
            "test_accuracy": round(test_acc, 4),
            "precision": round(prec, 4),
            "recall": round(rec, 4),
            "f1_score": round(f1, 4),
            "final_train_loss": train_losses[-1],
            "final_val_loss": val_losses[-1],
            "train_time_ms": round(q_train_time_ms, 2),
        },
        "confusion_matrix": cm,
        "training_history": {
            "epochs": history_epochs,
            "train_loss": train_losses,
            "val_loss": val_losses,
            "train_accuracy": train_accs,
            "val_accuracy": val_accs,
        },
        "scatter_preview": {
            "x": [round(float(r[0]), 4) for r in X_test[:60]],
            "y": [round(float(r[1]) if X_test.shape[1] > 1 else 0.0, 4) for r in X_test[:60]],
            "true_label": [int(v) for v in y_test[:60]],
            "predicted_label": [int(v) for v in final_preds[:60]],
        },
        "classical_comparison": classical_comparison,
        "circuit_diagram": str(circuit_diagram),
        "code": generated_code,
    }
