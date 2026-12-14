const API_BASE = import.meta.env.VITE_API_URL || ''

async function request(path, options = {}) {
  const token = localStorage.getItem('qs_token')
  const headers = {
    ...(options.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  })

  const isJson = (response.headers.get('content-type') || '').includes('application/json')
  const data = isJson ? await response.json() : await response.text()

  if (!response.ok) {
    const message =
      (typeof data === 'object' && (data.detail || data.message)) ||
      (typeof data === 'string' && data) ||
      `Request failed (${response.status})`
    throw new Error(typeof message === 'string' ? message : JSON.stringify(message))
  }

  return data
}

export const api = {
  // Health & LLM
  health: () => request('/api/health'),
  llmStatus: () => request('/api/chat/llm-status'),

  // Auth
  register: (payload) => request('/api/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  login: (payload) => request('/api/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  getMe: () => request('/api/auth/me'),

  // AI Assistant
  sendChat: (payload) => request('/api/chat/send', { method: 'POST', body: JSON.stringify(payload) }),
  listConversations: () => request('/api/chat/conversations'),
  getConversation: (id) => request(`/api/chat/conversations/${id}`),
  deleteConversation: (id) => request(`/api/chat/conversations/${id}`, { method: 'DELETE' }),

  // Circuits & Code Assistant
  getCircuitPresets: () => request('/api/circuits/presets'),
  runCircuit: (payload) => request('/api/circuits/run', { method: 'POST', body: JSON.stringify(payload) }),
  saveCircuit: (payload) => request('/api/circuits/save', { method: 'POST', body: JSON.stringify(payload) }),
  getSavedCircuits: () => request('/api/circuits/saved'),
  deleteSavedCircuit: (id) => request(`/api/circuits/saved/${id}`, { method: 'DELETE' }),
  codeAssist: (payload) => request('/api/circuits/code-assist', { method: 'POST', body: JSON.stringify(payload) }),

  // Quantum ML
  getQMLDatasets: () => request('/api/qml/datasets'),
  previewCSV: (file) => {
    const fd = new FormData()
    fd.append('file', file)
    return request('/api/qml/preview-csv', { method: 'POST', body: fd })
  },
  trainQML: (payload) => request('/api/qml/train', { method: 'POST', body: JSON.stringify(payload) }),

  // QAOA Optimization
  runQAOA: (payload) => request('/api/optimization/run', { method: 'POST', body: JSON.stringify(payload) }),

  // VQE Molecular Simulation
  getMolecules: () => request('/api/simulation/molecules'),
  runVQE: (payload) => request('/api/simulation/vqe', { method: 'POST', body: JSON.stringify(payload) }),

  // Dashboard & History
  getDashboard: () => request('/api/history/dashboard'),
  getExperiments: () => request('/api/history/experiments'),

  // AI Assistant Training & Persona
  getTrainingState: () => request('/api/training/state'),
  savePersona: (payload) => request('/api/training/persona', { method: 'POST', body: JSON.stringify(payload) }),
  addTrainingExample: (payload) => request('/api/training/examples', { method: 'POST', body: JSON.stringify(payload) }),
  deleteTrainingExample: (id) => request(`/api/training/examples/${id}`, { method: 'DELETE' }),
}
