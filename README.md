# QuantumSage – Your AI Quantum Companion

QuantumSage is a full-stack, multi-agent AI quantum computing platform that translates natural-language requests into real quantum simulations, machine learning experiments, combinatorial optimization, molecular energy calculations, and interactive Plotly visualizations.

## Architecture Overview

- **Frontend:** React 18, Vite, Tailwind CSS, Framer Motion, Lucide React, Plotly.js
- **Backend:** Python 3.13, FastAPI, Pydantic v2, Motor (async MongoDB), JWT + bcrypt
- **AI Multi-Agent Orchestrator:**
  - Intent Detection Agent (Llama 3.1 8B via Ollama primary, optional OpenAI GPT fallback, transparent deterministic NLP router when offline)
  - Task Router -> Specialized Agents (`QuantumCircuitAgent`, `QuantumMLAgent`, `QAOAOptimizationAgent`, `VQESimulationAgent`, `QuantumCodeAssistant`, `ExplanationAgent`)
- **Quantum Simulation Engines:**
  - **Qiskit 2.x + Qiskit Aer (`AerSimulator`)**: Circuit construction, shot sampling, statevector verification, QAOA, and VQE
  - **PennyLane + PyTorch**: Variational Quantum Classifier (VQC) with `AngleEmbedding` + `StronglyEntanglingLayers` benchmarked against Scikit-learn classical baselines (MLP, RBF SVM, Logistic Regression)
- **Database:** MongoDB (`Users`, `Conversations`, `Experiments`, `SavedCircuits`)

## Project Structure

```
qm1/
├── backend/
│   ├── main.py
│   ├── config.py
│   ├── database.py
│   ├── requirements.txt
│   ├── .env.example
│   ├── agents/          # orchestrator, intent, circuit, qml, optimization, vqe, code_assistant, explanation
│   ├── quantum/         # circuit_generator, circuit_executor, quantum_ml, qaoa_optimizer, vqe_simulator, classical_baseline
│   ├── services/        # llm_service, task_router, result_service, visualization_service
│   ├── routes/          # auth, chat, circuit, quantum_ml, optimization, simulation, history
│   ├── models/          # user_model, conversation_model, experiment_model
│   ├── utils/           # security, validators
│   └── tests/           # unit + FastAPI integration tests
├── frontend/
│   ├── src/
│   │   ├── pages/       # LandingPage, AssistantPage, WorkspacePage, QuantumMLPage, OptimizationPage, MolecularPage, DashboardPage, AuthPage
│   │   ├── components/  # Navbar, ParticleBackground, PlotlyChart, CircuitVisualizer, CodeBlock, ProtectedRoute
│   │   ├── context/     # AuthContext
│   │   └── services/    # api.js
│   └── package.json
└── sample_datasets/
    ├── quantum_moons.csv
    └── quantum_sensor_binary.csv
```

## Installation & Setup

### Prerequisites
- Python 3.11+ (tested on 3.13)
- Node.js 18+ and npm
- MongoDB running locally on `mongodb://localhost:27017`
- *(Optional)* Ollama running locally with `ollama pull llama3.1:8b`

### 1. Backend Setup

```powershell
cd backend
python -m venv .venv --system-site-packages
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
copy .env.example .env
.\.venv\Scripts\python.exe -m uvicorn main:app --reload --port 8000
```

Interactive OpenAPI docs are available at `http://localhost:8000/docs`.

### 2. Frontend Setup

```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

### 3. Running Automated Tests

```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest tests -v
```

## Key API Endpoints

| Method | Endpoint | Description |
| --- | --- | --- |
| `POST` | `/api/auth/register` | Register account & issue JWT |
| `POST` | `/api/auth/login` | Authenticate user & issue JWT |
| `GET` | `/api/auth/me` | Get current user profile (JWT) |
| `POST` | `/api/chat/send` | Multi-agent natural-language orchestration |
| `GET` | `/api/chat/conversations` | List user chat history (JWT) |
| `POST` | `/api/circuits/run` | Build & execute Qiskit circuit on AerSimulator |
| `POST` | `/api/circuits/save` | Save circuit to MongoDB (JWT) |
| `POST` | `/api/circuits/code-assist` | Generate, explain, debug, or sandbox-run code |
| `POST` | `/api/qml/train` | Train PennyLane+PyTorch VQC & classical comparison |
| `POST` | `/api/qml/preview-csv` | Upload and preview CSV dataset |
| `POST` | `/api/optimization/run` | Run QAOA (Max-Cut, Scheduling, TSP) |
| `POST` | `/api/simulation/vqe` | Run VQE molecular ground-state simulation |
| `GET` | `/api/history/dashboard` | User dashboard stats & saved projects (JWT) |
