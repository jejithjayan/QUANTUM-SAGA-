"""Pydantic models for Quantum Experiments, Circuits, QML, QAOA, and VQE."""

from datetime import datetime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class GateOperation(BaseModel):
    gate: str = Field(..., description="Gate name: h, x, y, z, cx, cz, rx, ry, rz, measure")
    targets: List[int] = Field(..., min_length=1)
    controls: List[int] = Field(default_factory=list)
    params: List[float] = Field(default_factory=list)


class CircuitBuildRequest(BaseModel):
    name: Optional[str] = "Custom Quantum Circuit"
    num_qubits: int = Field(2, ge=1, le=10)
    shots: int = Field(1024, ge=1, le=8192)
    operations: Optional[List[GateOperation]] = None
    prompt: Optional[str] = None
    preset: Optional[str] = None  # bell, ghz, superposition, qft_3, teleportation_demo
    seed: Optional[int] = 42


class SaveCircuitRequest(BaseModel):
    circuit_name: str = Field(..., min_length=1, max_length=120)
    circuit_code: str = Field(..., min_length=1, max_length=20000)
    circuit_configuration: Dict[str, Any] = Field(default_factory=dict)


class CodeAssistRequest(BaseModel):
    action: str = Field("explain", pattern=r"^(generate|explain|debug|validate_execute)$")
    framework: str = Field("qiskit", pattern=r"^(qiskit|pennylane)$")
    prompt: Optional[str] = None
    code: Optional[str] = None


class QMLTrainRequest(BaseModel):
    dataset_name: str = Field("moons", description="Built-in: moons, circles, iris_binary, wine_binary, or custom")
    csv_content: Optional[str] = None
    feature_columns: Optional[List[str]] = None
    target_column: Optional[str] = None
    num_qubits: int = Field(2, ge=2, le=6)
    num_layers: int = Field(2, ge=1, le=5)
    epochs: int = Field(25, ge=5, le=80)
    learning_rate: float = Field(0.1, gt=0.0001, le=1.0)
    test_size: float = Field(0.25, ge=0.1, le=0.5)
    scaler: str = Field("minmax", pattern=r"^(minmax|standard)$")
    compare_classical: bool = True


class QAOARequest(BaseModel):
    problem_type: str = Field("maxcut", pattern=r"^(maxcut|scheduling|tsp)$")
    num_nodes: int = Field(4, ge=3, le=6)
    edges: Optional[List[List[float]]] = None  # [[u, v], ...] or [[u, v, weight], ...]
    reps: int = Field(2, ge=1, le=5)
    shots: int = Field(1024, ge=128, le=8192)
    maxiter: int = Field(60, ge=10, le=150)
    optimizer: str = Field("COBYLA", pattern=r"^(COBYLA|SLSQP|Nelder-Mead)$")
    tasks: Optional[List[Dict[str, Any]]] = None  # for scheduling


class VQERequest(BaseModel):
    molecule: str = Field("H2", pattern=r"^(H2|HeH\+|LiH|BeH2)$")
    bond_length: float = Field(0.735, ge=0.3, le=3.5)
    ansatz: str = Field("RealAmplitudes", pattern=r"^(RealAmplitudes|EfficientSU2|TwoLocal|UCCSD-inspired)$")
    optimizer: str = Field("COBYLA", pattern=r"^(COBYLA|SLSQP|SPSA)$")
    maxiter: int = Field(60, ge=10, le=120)
    reps: int = Field(2, ge=1, le=4)
    compute_pes: bool = False


class ExperimentRecord(BaseModel):
    id: str
    user_id: str
    experiment_type: str
    input_parameters: Dict[str, Any]
    execution_status: str
    results: Dict[str, Any]
    created_at: datetime
