"""API integration tests using FastAPI TestClient against real MongoDB & quantum engines."""

import sys
import uuid
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from fastapi.testclient import TestClient
from main import app


def test_health_and_presets():
    with TestClient(app) as client:
        r = client.get("/api/health")
        assert r.status_code == 200
        assert r.json()["status"] == "healthy"

        p = client.get("/api/circuits/presets")
        assert p.status_code == 200
        assert len(p.json()["presets"]) >= 5


def test_auth_protected_dashboard_and_circuit_save():
    unique = uuid.uuid4().hex[:8]
    with TestClient(app) as client:
        # Unauthenticated dashboard fails
        unauth = client.get("/api/history/dashboard")
        assert unauth.status_code == 401

        # Register real user in MongoDB
        reg = client.post("/api/auth/register", json={
            "username": f"qsage_{unique}",
            "email": f"qsage_{unique}@example.com",
            "password": "TestPassword123!",
        })
        assert reg.status_code == 201
        token = reg.json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}

        # Run circuit with JWT
        run_res = client.post("/api/circuits/run", headers=headers, json={
            "preset": "bell",
            "shots": 256,
        })
        assert run_res.status_code == 200
        assert "00" in run_res.json()["results"]["counts"]

        # Save circuit
        save_res = client.post("/api/circuits/save", headers=headers, json={
            "circuit_name": "Test Bell Circuit",
            "circuit_code": run_res.json()["code"],
            "circuit_configuration": {"num_qubits": 2},
        })
        assert save_res.status_code == 200
        circuit_id = save_res.json()["id"]

        # Verify dashboard aggregates real data
        dash = client.get("/api/history/dashboard", headers=headers)
        assert dash.status_code == 200
        data = dash.json()
        assert data["total_tasks"] >= 1
        assert len(data["saved_circuits"]) == 1

        # Clean up saved circuit
        del_res = client.delete(f"/api/circuits/saved/{circuit_id}", headers=headers)
        assert del_res.status_code == 200


def test_chat_qml_qaoa_vqe_endpoints():
    with TestClient(app) as client:
        # AI Assistant chat endpoint
        chat = client.post("/api/chat/send", json={"message": "Generate a Bell state."})
        assert chat.status_code == 200
        chat_data = chat.json()
        assert chat_data["intent"] == "QUANTUM_CIRCUIT"
        assert chat_data["execution_status"] == "completed"
        assert len(chat_data["visualizations"]) == 2

        # QML training endpoint
        qml_res = client.post("/api/qml/train", json={
            "dataset_name": "moons",
            "num_qubits": 2,
            "num_layers": 1,
            "epochs": 5,
            "compare_classical": True,
        })
        assert qml_res.status_code == 200
        assert "test_accuracy" in qml_res.json()["results"]["metrics"]

        # QAOA optimization endpoint
        qaoa_res = client.post("/api/optimization/run", json={
            "problem_type": "maxcut",
            "num_nodes": 3,
            "reps": 1,
            "shots": 256,
            "maxiter": 20,
        })
        assert qaoa_res.status_code == 200
        assert "most_probable_bitstring" in qaoa_res.json()["results"]["solution"]

        # VQE simulation endpoint
        vqe_res = client.post("/api/simulation/vqe", json={
            "molecule": "H2",
            "bond_length": 0.735,
            "ansatz": "RealAmplitudes",
            "maxiter": 30,
            "reps": 1,
        })
        assert vqe_res.status_code == 200
        assert "vqe_energy_hartree" in vqe_res.json()["results"]["energies"]


def test_training_and_natural_conversation_flow():
    with TestClient(app) as client:
        # Teach a custom example
        add_res = client.post("/api/training/examples", json={
            "user_prompt": "what is my secret lucky code",
            "ideal_response": "Your lucky code is QS-777!",
            "tags": ["custom"],
            "source": "manual",
        })
        assert add_res.status_code == 201
        ex_id = add_res.json()["example"]["id"]

        # Verify assistant uses the learned example in conversation
        chat_res = client.post("/api/chat/send", json={"message": "what is my secret lucky code?"})
        assert chat_res.status_code == 200
        assert "QS-777" in chat_res.json()["content"]

        # Verify JSONL export works
        exp = client.get("/api/training/export-jsonl")
        assert exp.status_code == 200
        assert "QS-777" in exp.text

        # Clean up training entry
        del_res = client.delete(f"/api/training/examples/{ex_id}")
        assert del_res.status_code == 200


