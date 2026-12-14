import React, { useEffect, useState } from 'react'
import { BookmarkPlus, Cable, Code2, Cpu, Play, Plus, RotateCcw, ShieldCheck, Trash2 } from 'lucide-react'
import { api } from '../services/api'
import { useAuth } from '../context/AuthContext'
import ArduinoLab from '../components/ArduinoLab'
import CircuitVisualizer from '../components/CircuitVisualizer'
import CodeBlock from '../components/CodeBlock'
import PlotlyChart from '../components/PlotlyChart'

const GATES = ['h', 'x', 'y', 'z', 'cx', 'cz', 'rx', 'ry', 'rz', 'measure']

export default function WorkspacePage() {
  const { isAuthenticated } = useAuth()
  const [presets, setPresets] = useState([])
  const [numQubits, setNumQubits] = useState(2)
  const [shots, setShots] = useState(1024)
  const [circuitName, setCircuitName] = useState('Bell State Custom Lab')
  const [operations, setOperations] = useState([
    { gate: 'h', targets: [0], controls: [], params: [] },
    { gate: 'cx', targets: [1], controls: [0], params: [] },
    { gate: 'measure', targets: [0], controls: [], params: [] },
    { gate: 'measure', targets: [1], controls: [], params: [] },
  ])

  // Gate builder controls
  const [selectedGate, setSelectedGate] = useState('h')
  const [targetQubit, setTargetQubit] = useState(0)
  const [controlQubit, setControlQubit] = useState(0)
  const [angle, setAngle] = useState(1.5708)

  // Execution results & history
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [saveMessage, setSaveMessage] = useState('')
  const [localHistory, setLocalHistory] = useState([])

  // Restricted Code Sandbox tab
  const [activeTab, setActiveTab] = useState('builder')
  const [codeFramework, setCodeFramework] = useState('qiskit')
  const [customCode, setCustomCode] = useState(
    `from qiskit import QuantumCircuit\nfrom qiskit_aer import AerSimulator\n\nqc = QuantumCircuit(2, 2)\nqc.h(0)\nqc.cx(0, 1)\nqc.measure([0, 1], [0, 1])\n\ncounts = AerSimulator().run(qc, shots=1024).result().get_counts()\nprint("Counts:", counts)`
  )
  const [codeAssistResult, setCodeAssistResult] = useState(null)

  useEffect(() => {
    api.getCircuitPresets().then((d) => setPresets(d.presets || [])).catch(() => {})
    handleRunCircuit()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const addGate = () => {
    const g = selectedGate.toLowerCase()
    let op
    if (g === 'cx' || g === 'cz') {
      const tgt = targetQubit === controlQubit ? (controlQubit + 1) % numQubits : targetQubit
      op = { gate: g, targets: [tgt], controls: [controlQubit], params: [] }
    } else if (g === 'rx' || g === 'ry' || g === 'rz') {
      op = { gate: g, targets: [targetQubit], controls: [], params: [Number(angle)] }
    } else {
      op = { gate: g, targets: [targetQubit], controls: [], params: [] }
    }
    setOperations((prev) => [...prev, op])
  }

  const handleRunPreset = async (presetId) => {
    setLoading(true)
    setError('')
    try {
      const res = await api.runCircuit({ preset: presetId, shots: Number(shots) })
      setResult(res)
      setNumQubits(res.num_qubits)
      setOperations(res.operations || [])
      setCircuitName(res.title || presetId)
      setCustomCode(res.code || '')
      setLocalHistory((prev) => [{ title: res.title, qubits: res.num_qubits, counts: res.results.counts, time: new Date().toLocaleTimeString() }, ...prev.slice(0, 7)])
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const handleRunCircuit = async () => {
    if (operations.length === 0) {
      setError('Add at least one gate before running simulation.')
      return
    }
    setLoading(true)
    setError('')
    setSaveMessage('')
    try {
      const res = await api.runCircuit({
        name: circuitName,
        num_qubits: Number(numQubits),
        shots: Number(shots),
        operations,
      })
      setResult(res)
      setCustomCode(res.code || '')
      setLocalHistory((prev) => [{ title: res.title, qubits: res.num_qubits, counts: res.results.counts, time: new Date().toLocaleTimeString() }, ...prev.slice(0, 7)])
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const handleSaveCircuit = async () => {
    if (!isAuthenticated) {
      setSaveMessage('Please sign in first to save circuits to MongoDB.')
      return
    }
    try {
      await api.saveCircuit({
        circuit_name: circuitName || 'Quantum Circuit',
        circuit_code: result?.code || customCode,
        circuit_configuration: { num_qubits: numQubits, shots, operations },
      })
      setSaveMessage('Circuit saved to your MongoDB workspace!')
    } catch (err) {
      setSaveMessage(err.message)
    }
  }

  const handleCodeAssist = async (action) => {
    setLoading(true)
    setError('')
    try {
      const res = await api.codeAssist({
        action,
        framework: codeFramework,
        code: customCode,
        prompt: `Create a ${codeFramework} quantum circuit example`,
      })
      setCodeAssistResult(res)
      if (action === 'generate' && res.code) setCustomCode(res.code)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="relative z-10 mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">
            Quantum <span className="text-[#ff2d95]">Workspace</span> & Code Lab
          </h1>
          <p className="mt-1 text-sm text-[#b2b2c6]">
            Build visual circuits, run Qiskit AerSimulator shots, and debug Qiskit/PennyLane code safely.
          </p>
        </div>

        <div className="flex flex-wrap rounded-xl border border-white/10 bg-[#12121b] p-1 text-xs font-semibold">
          <button
            onClick={() => setActiveTab('builder')}
            className={`flex items-center gap-1.5 rounded-lg px-4 py-2 transition ${
              activeTab === 'builder' ? 'bg-[#ff2d95] text-white' : 'text-[#b5b5c9] hover:text-white'
            }`}
          >
            <Cpu className="h-3.5 w-3.5" /> Quantum Circuit
          </button>
          <button
            onClick={() => setActiveTab('arduino')}
            className={`flex items-center gap-1.5 rounded-lg px-4 py-2 transition ${
              activeTab === 'arduino' ? 'bg-[#ff6b00] text-white' : 'text-[#b5b5c9] hover:text-white'
            }`}
          >
            <Cable className="h-3.5 w-3.5" /> Arduino Uno & Sensors
          </button>
          <button
            onClick={() => setActiveTab('code')}
            className={`flex items-center gap-1.5 rounded-lg px-4 py-2 transition ${
              activeTab === 'code' ? 'bg-[#39ff14] text-[#0a0a0f]' : 'text-[#b5b5c9] hover:text-white'
            }`}
          >
            <Code2 className="h-3.5 w-3.5" /> AI Code Assistant
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-[#ff2d95]/50 bg-[#ff2d95]/10 px-4 py-3 text-xs text-[#ff2d95]">
          {error}
        </div>
      )}

      {activeTab === 'arduino' ? (
        <ArduinoLab />
      ) : activeTab === 'builder' ? (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left Controls */}
          <div className="glass-card space-y-5 rounded-2xl p-5 lg:col-span-4">
            <div>
              <label className="text-xs font-semibold uppercase tracking-wider text-[#ff2d95]">
                Quick Quantum Presets
              </label>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {presets.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => handleRunPreset(p.id)}
                    className="rounded-lg border border-white/10 bg-[#141420] px-2.5 py-1.5 text-[11px] text-[#e2e2f0] transition hover:border-[#39ff14]/60 hover:text-[#39ff14]"
                  >
                    {p.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-[#b5b5c9]">Qubits (1–10)</label>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={numQubits}
                  onChange={(e) => {
                    const n = Math.max(1, Math.min(10, Number(e.target.value) || 1))
                    setNumQubits(n)
                    setOperations((prev) =>
                      prev.filter((op) => [...op.targets, ...op.controls].every((q) => q < n))
                    )
                  }}
                  className="mt-1 w-full rounded-lg border border-white/15 bg-[#0c0c14] px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="text-xs text-[#b5b5c9]">Shots</label>
                <input
                  type="number"
                  min={64}
                  max={8192}
                  step={128}
                  value={shots}
                  onChange={(e) => setShots(Number(e.target.value) || 1024)}
                  className="mt-1 w-full rounded-lg border border-white/15 bg-[#0c0c14] px-3 py-2 text-sm text-white"
                />
              </div>
            </div>

            <div>
              <label className="text-xs text-[#b5b5c9]">Circuit Name</label>
              <input
                type="text"
                value={circuitName}
                onChange={(e) => setCircuitName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-white/15 bg-[#0c0c14] px-3 py-2 text-sm text-white"
              />
            </div>

            {/* Gate Builder */}
            <div className="rounded-xl border border-[#39ff14]/25 bg-[#0e0e16] p-3.5 space-y-3">
              <div className="text-xs font-semibold uppercase tracking-wider text-[#39ff14]">
                Add Gate Operation
              </div>
              <div className="flex flex-wrap gap-1.5">
                {GATES.map((g) => (
                  <button
                    key={g}
                    onClick={() => setSelectedGate(g)}
                    className={`rounded-md px-2.5 py-1 font-mono text-xs font-bold uppercase transition ${
                      selectedGate === g
                        ? 'bg-[#ff2d95] text-white'
                        : 'border border-white/10 bg-[#151522] text-[#c8c8dc] hover:border-[#ff2d95]/50'
                    }`}
                  >
                    {g}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2">
                {(selectedGate === 'cx' || selectedGate === 'cz') && (
                  <div>
                    <label className="text-[11px] text-[#a1a1b5]">Control Qubit</label>
                    <select
                      value={controlQubit}
                      onChange={(e) => setControlQubit(Number(e.target.value))}
                      className="mt-1 w-full rounded-lg border border-white/15 bg-[#0c0c14] px-2 py-1.5 text-xs text-white"
                    >
                      {Array.from({ length: numQubits }, (_, i) => (
                        <option key={i} value={i}>q[{i}]</option>
                      ))}
                    </select>
                  </div>
                )}
                <div>
                  <label className="text-[11px] text-[#a1a1b5]">Target Qubit</label>
                  <select
                    value={targetQubit}
                    onChange={(e) => setTargetQubit(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-white/15 bg-[#0c0c14] px-2 py-1.5 text-xs text-white"
                  >
                    {Array.from({ length: numQubits }, (_, i) => (
                      <option key={i} value={i}>q[{i}]</option>
                    ))}
                  </select>
                </div>
                {(selectedGate === 'rx' || selectedGate === 'ry' || selectedGate === 'rz') && (
                  <div>
                    <label className="text-[11px] text-[#a1a1b5]">Angle (rad)</label>
                    <input
                      type="number"
                      step={0.1}
                      value={angle}
                      onChange={(e) => setAngle(Number(e.target.value))}
                      className="mt-1 w-full rounded-lg border border-white/15 bg-[#0c0c14] px-2 py-1.5 text-xs text-white"
                    />
                  </div>
                )}
              </div>

              <div className="flex gap-2">
                <button
                  onClick={addGate}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#39ff14]/50 bg-[#39ff14]/15 py-2 text-xs font-bold text-[#39ff14] hover:bg-[#39ff14]/25"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Gate
                </button>
                <button
                  onClick={() => setOperations((prev) => prev.slice(0, -1))}
                  className="rounded-lg border border-white/15 px-3 py-2 text-xs text-[#b5b5c9] hover:text-white"
                  title="Undo last gate"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
                <button
                  onClick={() => setOperations([])}
                  className="rounded-lg border border-[#ff2d95]/30 px-3 py-2 text-xs text-[#ff2d95] hover:bg-[#ff2d95]/10"
                  title="Clear circuit"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="flex gap-2">
              <button
                onClick={handleRunCircuit}
                disabled={loading}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#ff2d95] to-[#ff6b00] py-3 text-sm font-bold text-white shadow-neon-pink transition hover:brightness-110 disabled:opacity-50"
              >
                <Play className="h-4 w-4" />
                {loading ? 'Simulating...' : 'Simulate Circuit'}
              </button>
              <button
                onClick={handleSaveCircuit}
                className="flex items-center gap-1.5 rounded-xl border border-[#ffff00]/40 bg-[#ffff00]/10 px-4 py-3 text-xs font-semibold text-[#ffff00] hover:bg-[#ffff00]/20"
              >
                <BookmarkPlus className="h-4 w-4" />
                Save
              </button>
            </div>
            {saveMessage && <p className="text-xs text-[#39ff14]">{saveMessage}</p>}
          </div>

          {/* Right Visualizations & Code */}
          <div className="space-y-6 lg:col-span-8">
            <CircuitVisualizer
              circuitData={
                result?.circuit_data || {
                  num_qubits: numQubits,
                  operations,
                  circuit_depth: operations.length,
                }
              }
            />

            {result?.visualizations && (
              <div className="grid gap-4 md:grid-cols-2">
                {result.visualizations.map((viz, i) => (
                  <div key={viz.id || i} className="glass-card rounded-2xl p-4">
                    <PlotlyChart spec={viz} height={270} />
                  </div>
                ))}
              </div>
            )}

            {result?.code && <CodeBlock code={result.code} filename="quantumsage_circuit.py" title="Generated Qiskit Circuit Code" />}

            {result?.gate_steps && result.gate_steps.length > 0 && (
              <div className="glass-card rounded-2xl p-5">
                <h3 className="font-heading text-sm font-bold text-[#ff00ff]">
                  Gate-by-Gate Operation Breakdown
                </h3>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  {result.gate_steps.map((gs) => (
                    <div key={gs.step} className="rounded-xl border border-white/10 bg-[#0e0e16] p-3 text-xs">
                      <span className="font-mono font-bold text-[#39ff14]">
                        Step {gs.step}: {gs.gate}
                      </span>{' '}
                      <span className="text-[#a1a1b5]">
                        (q{gs.targets.join(', ')})
                      </span>
                      <p className="mt-1 text-[#c8c8dc]">{gs.explanation}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {localHistory.length > 0 && (
              <div className="glass-card rounded-2xl p-4">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#ffff00]">
                  Session Execution History
                </h3>
                <div className="mt-2 space-y-1.5 text-xs">
                  {localHistory.map((h, i) => (
                    <div key={i} className="flex flex-wrap justify-between rounded-lg bg-[#0d0d14] px-3 py-2">
                      <span className="font-medium text-white">{h.title} ({h.qubits}q)</span>
                      <span className="font-mono text-[#39ff14]">{JSON.stringify(h.counts)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* AI CODE ASSISTANT TAB */
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="glass-card space-y-4 rounded-2xl p-5 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-[#39ff14]" />
                <span className="font-heading text-sm font-bold text-white">
                  Restricted Quantum Code Sandbox
                </span>
              </div>
              <select
                value={codeFramework}
                onChange={(e) => setCodeFramework(e.target.value)}
                className="rounded-lg border border-white/15 bg-[#0d0d15] px-3 py-1.5 text-xs text-white"
              >
                <option value="qiskit">Qiskit 2.x</option>
                <option value="pennylane">PennyLane</option>
              </select>
            </div>

            <textarea
              rows={14}
              value={customCode}
              onChange={(e) => setCustomCode(e.target.value)}
              className="w-full rounded-xl border border-[#ff00ff]/30 bg-[#08080e] p-4 font-mono text-xs leading-relaxed text-[#f4f4f8] focus:border-[#39ff14] focus:outline-none"
            />

            <div className="flex flex-wrap gap-2.5">
              <button
                onClick={() => handleCodeAssist('validate_execute')}
                disabled={loading}
                className="rounded-xl bg-gradient-to-r from-[#39ff14] to-[#ffff00] px-4 py-2.5 text-xs font-bold text-[#0a0a0f]"
              >
                Validate & Execute in Sandbox
              </button>
              <button
                onClick={() => handleCodeAssist('explain')}
                disabled={loading}
                className="rounded-xl border border-[#ff2d95]/50 bg-[#ff2d95]/15 px-4 py-2.5 text-xs font-semibold text-[#ff2d95]"
              >
                Explain Code
              </button>
              <button
                onClick={() => handleCodeAssist('debug')}
                disabled={loading}
                className="rounded-xl border border-[#ff6b00]/50 bg-[#ff6b00]/15 px-4 py-2.5 text-xs font-semibold text-[#ff6b00]"
              >
                Find Errors & Fix
              </button>
              <button
                onClick={() => handleCodeAssist('generate')}
                disabled={loading}
                className="rounded-xl border border-[#ff00ff]/50 bg-[#ff00ff]/15 px-4 py-2.5 text-xs font-semibold text-[#ff00ff]"
              >
                Generate Example
              </button>
            </div>
          </div>

          <div className="glass-card space-y-4 rounded-2xl p-5 lg:col-span-5">
            <h3 className="font-heading text-sm font-bold text-[#ff2d95]">
              Code Analysis & Sandbox Output
            </h3>
            {!codeAssistResult ? (
              <p className="text-xs text-[#9b9bb4]">
                Click Validate & Execute, Explain Code, or Find Errors to inspect your quantum snippet.
              </p>
            ) : (
              <div className="space-y-4 text-xs">
                <div className="whitespace-pre-wrap rounded-xl border border-white/10 bg-[#0d0d14] p-3.5 leading-relaxed text-[#e5e5f4]">
                  {codeAssistResult.explanation}
                </div>
                {codeAssistResult.results?.sandbox_execution && (
                  <div className="rounded-xl border border-[#39ff14]/30 bg-[#0a0f0c] p-3.5">
                    <p className="font-mono font-bold text-[#39ff14]">
                      Sandbox Status: {codeAssistResult.results.sandbox_execution.status}
                    </p>
                    {codeAssistResult.results.sandbox_execution.issues?.length > 0 && (
                      <ul className="mt-2 list-disc pl-4 text-[#ff2d95]">
                        {codeAssistResult.results.sandbox_execution.issues.map((iss, idx) => (
                          <li key={idx}>{iss}</li>
                        ))}
                      </ul>
                    )}
                    {codeAssistResult.results.sandbox_execution.stdout && (
                      <pre className="mt-2 overflow-x-auto font-mono text-[11px] text-white">
                        {codeAssistResult.results.sandbox_execution.stdout}
                      </pre>
                    )}
                    {codeAssistResult.results.sandbox_execution.ascii_diagram && (
                      <pre className="mt-2 overflow-x-auto font-mono text-[11px] text-[#39ff14]">
                        {codeAssistResult.results.sandbox_execution.ascii_diagram}
                      </pre>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
