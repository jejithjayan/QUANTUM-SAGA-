import React, { useState } from 'react'
import { Network, Play } from 'lucide-react'
import { api } from '../services/api'
import PlotlyChart from '../components/PlotlyChart'
import CircuitVisualizer from '../components/CircuitVisualizer'
import CodeBlock from '../components/CodeBlock'

export default function OptimizationPage() {
  const [problemType, setProblemType] = useState('maxcut')
  const [numNodes, setNumNodes] = useState(4)
  const [edgesText, setEdgesText] = useState('0-1:1, 1-2:1, 2-3:1, 3-0:1, 0-2:1')
  const [tasksText, setTasksText] = useState('Job A:3, Job B:2, Job C:4, Job D:1')
  const [reps, setReps] = useState(2)
  const [shots, setShots] = useState(1024)
  const [maxiter, setMaxiter] = useState(50)
  const [optimizer, setOptimizer] = useState('COBYLA')

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState(null)

  const parseEdges = (text) => {
    const parsed = []
    for (const part of text.split(',')) {
      const m = part.trim().match(/^(\d+)\s*-\s*(\d+)(?:\s*:\s*([0-9.]+))?$/)
      if (m) {
        parsed.push([Number(m[1]), Number(m[2]), m[3] ? Number(m[3]) : 1.0])
      }
    }
    return parsed
  }

  const parseTasks = (text) => {
    return text
      .split(',')
      .map((s) => {
        const [name, dur] = s.split(':')
        return { name: (name || 'Task').trim(), duration: Number(dur) || 1 }
      })
      .filter((t) => t.name)
  }

  const handleRun = async () => {
    setLoading(true)
    setError('')
    try {
      const payload = {
        problem_type: problemType,
        num_nodes: Number(numNodes),
        reps: Number(reps),
        shots: Number(shots),
        maxiter: Number(maxiter),
        optimizer,
      }
      if (problemType === 'maxcut') {
        payload.edges = parseEdges(edgesText)
      } else if (problemType === 'scheduling') {
        payload.tasks = parseTasks(tasksText)
      }
      const res = await api.runQAOA(payload)
      setResult(res)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const qaoaRes = result?.results
  const graphNodes = qaoaRes?.graph?.nodes || []
  const graphEdges = qaoaRes?.graph?.edges || []
  const bitstring = qaoaRes?.solution?.most_probable_bitstring || ''

  return (
    <div className="relative z-10 mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">
          QAOA <span className="text-[#ff6b00]">Optimization Studio</span>
        </h1>
        <p className="mt-1 text-sm text-[#b2b2c6]">
          Solve Max-Cut, 2-Machine Job Scheduling, and TSP problems with Qiskit QAOA and compare against exact classical solvers.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-[#ff2d95]/50 bg-[#ff2d95]/10 px-4 py-3 text-xs text-[#ff2d95]">
          {error}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Controls */}
        <div className="glass-card space-y-4 rounded-2xl p-5 lg:col-span-4">
          <div>
            <label className="text-xs font-semibold uppercase tracking-wider text-[#ff6b00]">
              Optimization Problem
            </label>
            <select
              value={problemType}
              onChange={(e) => setProblemType(e.target.value)}
              className="mt-2 w-full rounded-xl border border-white/15 bg-[#0d0d15] px-3 py-2.5 text-sm text-white"
            >
              <option value="maxcut">Max-Cut Graph Partitioning</option>
              <option value="scheduling">2-Machine Job Scheduling</option>
              <option value="tsp">3-City Traveling Salesperson (TSP)</option>
            </select>
          </div>

          {problemType === 'maxcut' && (
            <>
              <div>
                <label className="text-xs text-[#b5b5c9]">Graph Nodes (3–6)</label>
                <input
                  type="number"
                  min={3}
                  max={6}
                  value={numNodes}
                  onChange={(e) => setNumNodes(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-white/15 bg-[#0c0c14] px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="text-xs text-[#b5b5c9]">Edges (u-v:weight, comma-separated)</label>
                <textarea
                  rows={3}
                  value={edgesText}
                  onChange={(e) => setEdgesText(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-white/15 bg-[#0c0c14] p-2.5 font-mono text-xs text-white"
                />
              </div>
            </>
          )}

          {problemType === 'scheduling' && (
            <div>
              <label className="text-xs text-[#b5b5c9]">Jobs (Name:Duration, comma-separated)</label>
              <textarea
                rows={3}
                value={tasksText}
                onChange={(e) => setTasksText(e.target.value)}
                className="mt-1 w-full rounded-lg border border-white/15 bg-[#0c0c14] p-2.5 font-mono text-xs text-white"
              />
            </div>
          )}

          {problemType === 'tsp' && (
            <div className="rounded-xl border border-[#ffff00]/30 bg-[#ffff00]/5 p-3 text-xs text-[#ffff00]">
              3-City weighted TSP encoded into a 4-qubit Ising QUBO Hamiltonian with constraint penalties.
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-[#b5b5c9]">QAOA Depth (p)</label>
              <input
                type="number"
                min={1}
                max={4}
                value={reps}
                onChange={(e) => setReps(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-white/15 bg-[#0c0c14] px-3 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="text-xs text-[#b5b5c9]">Shots</label>
              <input
                type="number"
                min={128}
                max={4096}
                step={128}
                value={shots}
                onChange={(e) => setShots(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-white/15 bg-[#0c0c14] px-3 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="text-xs text-[#b5b5c9]">Optimizer</label>
              <select
                value={optimizer}
                onChange={(e) => setOptimizer(e.target.value)}
                className="mt-1 w-full rounded-lg border border-white/15 bg-[#0c0c14] px-2 py-2 text-xs text-white"
              >
                <option value="COBYLA">COBYLA</option>
                <option value="SLSQP">SLSQP</option>
                <option value="Nelder-Mead">Nelder-Mead</option>
              </select>
            </div>
            <div>
              <label className="text-xs text-[#b5b5c9]">Max Iterations</label>
              <input
                type="number"
                min={10}
                max={120}
                value={maxiter}
                onChange={(e) => setMaxiter(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-white/15 bg-[#0c0c14] px-3 py-2 text-sm text-white"
              />
            </div>
          </div>

          <button
            onClick={handleRun}
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#ff6b00] to-[#ff2d95] py-3 text-sm font-bold text-white shadow-neon-orange transition hover:brightness-110 disabled:opacity-50"
          >
            <Play className="h-4 w-4" />
            {loading ? 'Optimizing with QAOA...' : 'Execute QAOA Optimization'}
          </button>
        </div>

        {/* Results */}
        <div className="space-y-6 lg:col-span-8">
          {!qaoaRes ? (
            <div className="glass-card flex min-h-[360px] flex-col items-center justify-center rounded-2xl p-8 text-center">
              <Network className="h-14 w-14 text-[#ff6b00] opacity-80" />
              <h3 className="mt-4 font-heading text-lg font-bold text-white">
                Configure & Run QAOA
              </h3>
              <p className="mt-2 max-w-md text-xs text-[#a1a1b5]">
                QAOA alternates cost and mixer unitaries on Qiskit AerSimulator to sample optimal bitstrings
                and compares the quantum solution against an exact classical solver.
              </p>
            </div>
          ) : (
            <>
              {/* Key metrics */}
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <div className="glass-card rounded-2xl p-4">
                  <p className="text-[11px] uppercase text-[#a1a1b5]">Top Bitstring</p>
                  <p className="mt-1 font-mono text-xl font-bold text-[#39ff14]">
                    |{qaoaRes.solution.most_probable_bitstring}⟩
                  </p>
                </div>
                <div className="glass-card rounded-2xl p-4">
                  <p className="text-[11px] uppercase text-[#a1a1b5]">Approx Ratio</p>
                  <p className="mt-1 font-display text-xl font-bold text-[#ffff00]">
                    {qaoaRes.solution.approximation_ratio}
                  </p>
                </div>
                <div className="glass-card rounded-2xl p-4">
                  <p className="text-[11px] uppercase text-[#a1a1b5]">Final Energy</p>
                  <p className="mt-1 font-display text-xl font-bold text-[#ff2d95]">
                    {qaoaRes.final_energy}
                  </p>
                </div>
                <div className="glass-card rounded-2xl p-4">
                  <p className="text-[11px] uppercase text-[#a1a1b5]">Classical Optimal</p>
                  <p className="mt-1 font-mono text-xl font-bold text-[#ff6b00]">
                    {qaoaRes.classical_comparison.optimal_value ??
                      qaoaRes.classical_comparison.optimal_makespan ??
                      qaoaRes.classical_comparison.optimal_cost}
                  </p>
                </div>
              </div>

              {/* Graph SVG + Classical Baseline */}
              <div className="grid gap-4 md:grid-cols-2">
                <div className="glass-card rounded-2xl p-4">
                  <h3 className="font-heading text-xs font-bold uppercase tracking-wider text-[#ff6b00]">
                    Problem Graph & Quantum Partition
                  </h3>
                  <svg viewBox="0 0 280 220" className="mt-2 h-52 w-full">
                    {(() => {
                      const n = graphNodes.length || 1
                      const coords = graphNodes.map((_, i) => {
                        const angle = (2 * Math.PI * i) / n - Math.PI / 2
                        return {
                          x: 140 + 78 * Math.cos(angle),
                          y: 112 + 74 * Math.sin(angle),
                        }
                      })
                      return (
                        <>
                          {graphEdges.map((e, i) => {
                            const a = coords[e.source]
                            const b = coords[e.target]
                            if (!a || !b) return null
                            const isCut =
                              problemType === 'maxcut' &&
                              bitstring[e.source] !== undefined &&
                              bitstring[e.source] !== bitstring[e.target]
                            return (
                              <g key={`e-${i}`}>
                                <line
                                  x1={a.x}
                                  y1={a.y}
                                  x2={b.x}
                                  y2={b.y}
                                  stroke={isCut ? '#ffff00' : 'rgba(255,255,255,0.25)'}
                                  strokeWidth={isCut ? 2.8 : 1.5}
                                  strokeDasharray={isCut ? '5 3' : undefined}
                                />
                                <text
                                  x={(a.x + b.x) / 2}
                                  y={(a.y + b.y) / 2 - 4}
                                  fill="#c8c8dc"
                                  fontSize="10"
                                  textAnchor="middle"
                                >
                                  {e.weight}
                                </text>
                              </g>
                            )
                          })}
                          {graphNodes.map((node, i) => {
                            const c = coords[i]
                            const group = bitstring[i] === '1'
                            const fill = group ? '#39ff14' : '#ff2d95'
                            return (
                              <g key={`n-${i}`}>
                                <circle cx={c.x} cy={c.y} r={18} fill={fill} stroke="#ffffff" strokeWidth="1.5" />
                                <text
                                  x={c.x}
                                  y={c.y + 4}
                                  textAnchor="middle"
                                  fill={group ? '#0a0a0f' : '#ffffff'}
                                  fontSize="11"
                                  fontWeight="700"
                                >
                                  {node.label}
                                </text>
                              </g>
                            )
                          })}
                        </>
                      )
                    })()}
                  </svg>
                  <p className="text-[11px] text-[#a1a1b5]">
                    Pink = Group 0 · Green = Group 1 · Yellow dashed = Cut edges
                  </p>
                </div>

                <div className="glass-card rounded-2xl p-4 space-y-3 text-xs">
                  <h3 className="font-heading text-xs font-bold uppercase tracking-wider text-[#39ff14]">
                    Quantum vs Classical Baseline
                  </h3>
                  <div className="rounded-xl border border-white/10 bg-[#0d0d14] p-3">
                    <p className="text-[#ff2d95] font-semibold">QAOA Result</p>
                    <pre className="mt-1 whitespace-pre-wrap font-mono text-[11px] text-[#e6e6f4]">
                      {JSON.stringify(qaoaRes.solution, null, 2)}
                    </pre>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-[#0d0d14] p-3">
                    <p className="text-[#ffff00] font-semibold">
                      Classical ({qaoaRes.classical_comparison.method})
                    </p>
                    <pre className="mt-1 whitespace-pre-wrap font-mono text-[11px] text-[#e6e6f4]">
                      {JSON.stringify(qaoaRes.classical_comparison, null, 2)}
                    </pre>
                  </div>
                </div>
              </div>

              {/* Charts */}
              <div className="grid gap-4 md:grid-cols-2">
                {result.visualizations.map((viz, idx) => (
                  <div key={viz.id || idx} className="glass-card rounded-2xl p-4">
                    <PlotlyChart spec={viz} height={270} />
                  </div>
                ))}
              </div>

              <CircuitVisualizer circuitData={result.circuit_data} />

              <div className="glass-card rounded-2xl p-5">
                <h3 className="font-heading text-sm font-bold text-[#ff00ff]">Scientific Summary</h3>
                <p className="mt-2 whitespace-pre-wrap text-xs leading-relaxed text-[#d6d6e8]">
                  {result.explanation}
                </p>
              </div>

              <CodeBlock code={qaoaRes.code} filename="quantumsage_qaoa.py" title="QAOA Qiskit Script" />
            </>
          )}
        </div>
      </div>
    </div>
  )
}
