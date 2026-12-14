import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Activity, Atom, BrainCircuit, Cpu, Network, Trash2 } from 'lucide-react'
import { api } from '../services/api'
import { useAuth } from '../context/AuthContext'
import CodeBlock from '../components/CodeBlock'

export default function DashboardPage() {
  const { user } = useAuth()
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selectedCircuit, setSelectedCircuit] = useState(null)

  const loadDashboard = async () => {
    setLoading(true)
    setError('')
    try {
      const data = await api.getDashboard()
      setStats(data)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadDashboard()
  }, [])

  const handleDeleteCircuit = async (id) => {
    try {
      await api.deleteSavedCircuit(id)
      setStats((prev) => ({
        ...prev,
        saved_circuits: prev.saved_circuits.filter((c) => c.id !== id),
      }))
      if (selectedCircuit?.id === id) setSelectedCircuit(null)
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <div className="relative z-10 mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">
            Researcher <span className="text-[#ff2d95]">Dashboard</span>
          </h1>
          <p className="mt-1 text-sm text-[#b2b2c6]">
            Welcome back, <span className="font-semibold text-[#39ff14]">{user?.username}</span> · Personal MongoDB experiment telemetry & saved circuits.
          </p>
        </div>
        <Link
          to="/assistant"
          className="rounded-xl bg-gradient-to-r from-[#ff2d95] to-[#ff6b00] px-4 py-2.5 text-xs font-bold text-white shadow-neon-pink"
        >
          + New AI Experiment
        </Link>
      </div>

      {error && (
        <div className="rounded-xl border border-[#ff2d95]/50 bg-[#ff2d95]/10 px-4 py-3 text-xs text-[#ff2d95]">
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex min-h-[260px] items-center justify-center">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-[#ff2d95] border-t-[#39ff14]" />
        </div>
      ) : (
        stats && (
          <>
            {/* Summary Cards */}
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
              <div className="glass-card rounded-2xl p-4">
                <div className="flex items-center justify-between text-[#ff2d95]">
                  <span className="text-xs uppercase text-[#a1a1b5]">Total Tasks</span>
                  <Activity className="h-4 w-4" />
                </div>
                <p className="mt-2 font-display text-3xl font-bold text-white">{stats.total_tasks}</p>
              </div>
              <div className="glass-card rounded-2xl p-4">
                <div className="flex items-center justify-between text-[#39ff14]">
                  <span className="text-xs uppercase text-[#a1a1b5]">Circuits</span>
                  <Cpu className="h-4 w-4" />
                </div>
                <p className="mt-2 font-display text-3xl font-bold text-[#39ff14]">
                  {stats.circuits_generated}
                </p>
              </div>
              <div className="glass-card rounded-2xl p-4">
                <div className="flex items-center justify-between text-[#ffff00]">
                  <span className="text-xs uppercase text-[#a1a1b5]">QML Runs</span>
                  <BrainCircuit className="h-4 w-4" />
                </div>
                <p className="mt-2 font-display text-3xl font-bold text-[#ffff00]">
                  {stats.ml_experiments}
                </p>
              </div>
              <div className="glass-card rounded-2xl p-4">
                <div className="flex items-center justify-between text-[#ff6b00]">
                  <span className="text-xs uppercase text-[#a1a1b5]">QAOA Runs</span>
                  <Network className="h-4 w-4" />
                </div>
                <p className="mt-2 font-display text-3xl font-bold text-[#ff6b00]">
                  {stats.optimization_experiments}
                </p>
              </div>
              <div className="glass-card rounded-2xl p-4">
                <div className="flex items-center justify-between text-[#ff00ff]">
                  <span className="text-xs uppercase text-[#a1a1b5]">VQE Sims</span>
                  <Atom className="h-4 w-4" />
                </div>
                <p className="mt-2 font-display text-3xl font-bold text-[#ff00ff]">
                  {stats.vqe_simulations}
                </p>
              </div>
            </div>

            <div className="grid gap-6 lg:grid-cols-12">
              {/* Recent Activity */}
              <div className="glass-card rounded-2xl p-5 lg:col-span-7">
                <h2 className="font-heading text-base font-bold text-white">
                  Recent Experiment History
                </h2>
                {stats.recent_activity.length === 0 ? (
                  <p className="mt-4 text-xs text-[#9b9bb4]">
                    No experiments recorded yet. Run any circuit, QML, QAOA, or VQE task while signed in!
                  </p>
                ) : (
                  <div className="mt-4 space-y-2.5">
                    {stats.recent_activity.map((exp) => (
                      <div
                        key={exp.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0d0d15] px-4 py-3 text-xs"
                      >
                        <div>
                          <span className="rounded bg-[#ff2d95]/20 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-[#ff2d95]">
                            {exp.experiment_type}
                          </span>
                          <span className="ml-2 font-medium text-white">
                            {exp.input_parameters?.name ||
                              exp.input_parameters?.dataset_name ||
                              exp.input_parameters?.molecule ||
                              exp.input_parameters?.problem_type ||
                              'Quantum Task'}
                          </span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-mono text-[#39ff14]">{exp.execution_status}</span>
                          <span className="text-[#8f8fa6]">
                            {new Date(exp.created_at).toLocaleString()}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Saved Circuits */}
              <div className="glass-card rounded-2xl p-5 lg:col-span-5">
                <h2 className="font-heading text-base font-bold text-[#39ff14]">Saved Circuits</h2>
                {stats.saved_circuits.length === 0 ? (
                  <p className="mt-4 text-xs text-[#9b9bb4]">
                    No saved circuits yet. Save any circuit from the Quantum Workspace!
                  </p>
                ) : (
                  <div className="mt-4 space-y-2">
                    {stats.saved_circuits.map((c) => (
                      <div
                        key={c.id}
                        onClick={() => setSelectedCircuit(c)}
                        className={`flex cursor-pointer items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs transition ${
                          selectedCircuit?.id === c.id
                            ? 'border-[#39ff14]/60 bg-[#39ff14]/10'
                            : 'border-white/10 bg-[#0d0d15] hover:border-[#ff2d95]/40'
                        }`}
                      >
                        <div>
                          <p className="font-semibold text-white">{c.circuit_name}</p>
                          <p className="text-[11px] text-[#9b9bb4]">
                            {c.circuit_configuration?.num_qubits || '?'} qubits ·{' '}
                            {new Date(c.created_at).toLocaleDateString()}
                          </p>
                        </div>
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            handleDeleteCircuit(c.id)
                          }}
                          className="rounded p-1 text-[#ff2d95] hover:bg-[#ff2d95]/15"
                          title="Delete saved circuit"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {selectedCircuit && (
              <CodeBlock
                code={selectedCircuit.circuit_code}
                filename={`${selectedCircuit.circuit_name.replace(/\s+/g, '_').toLowerCase()}.py`}
                title={`Saved Circuit: ${selectedCircuit.circuit_name}`}
              />
            )}
          </>
        )
      )}
    </div>
  )
}
