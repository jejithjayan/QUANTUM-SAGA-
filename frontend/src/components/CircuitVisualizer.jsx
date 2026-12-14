import React, { useState } from 'react'

const GATE_COLORS = {
  H: { bg: '#ff2d95', border: '#ff77bb', text: '#ffffff' },
  X: { bg: '#39ff14', border: '#8aff70', text: '#0a0a0f' },
  Y: { bg: '#ff6b00', border: '#ffa259', text: '#0a0a0f' },
  Z: { bg: '#ff00ff', border: '#ff77ff', text: '#ffffff' },
  S: { bg: '#ffff00', border: '#ffff88', text: '#0a0a0f' },
  T: { bg: '#ffff00', border: '#ffff88', text: '#0a0a0f' },
  RX: { bg: '#ff6b00', border: '#ffb278', text: '#0a0a0f' },
  RY: { bg: '#ff2d95', border: '#ff8ec6', text: '#ffffff' },
  RZ: { bg: '#ff00ff', border: '#ff8eff', text: '#ffffff' },
  MEASURE: { bg: '#1e1e2d', border: '#ffff00', text: '#ffff00' },
}

export default function CircuitVisualizer({ circuitData }) {
  const [viewMode, setViewMode] = useState('svg')

  if (!circuitData) return null
  const numQubits = circuitData.num_qubits || 2
  const operations = circuitData.operations || []
  const ascii = circuitData.ascii_diagram || ''

  const wireSpacing = 48
  const colWidth = 62
  const leftPad = 64
  const topPad = 32
  const svgWidth = Math.max(420, leftPad + operations.length * colWidth + 48)
  const svgHeight = topPad + numQubits * wireSpacing + 20

  return (
    <div className="rounded-xl border border-[#ff2d95]/25 bg-[#0e0e16]/90 p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#ff2d95]">
            Quantum Circuit Diagram
          </span>
          {circuitData.circuit_depth !== undefined && (
            <span className="rounded-full border border-[#39ff14]/35 bg-[#39ff14]/10 px-2.5 py-0.5 text-[11px] text-[#39ff14]">
              Depth: {circuitData.circuit_depth} · {numQubits} Qubits
            </span>
          )}
        </div>
        {operations.length > 0 && (
          <div className="flex rounded-lg border border-white/10 bg-[#141420] p-0.5 text-xs">
            <button
              onClick={() => setViewMode('svg')}
              className={`rounded-md px-2.5 py-1 transition ${
                viewMode === 'svg' ? 'bg-[#ff2d95] text-white' : 'text-[#a1a1b5] hover:text-white'
              }`}
            >
              Interactive SVG
            </button>
            <button
              onClick={() => setViewMode('ascii')}
              className={`rounded-md px-2.5 py-1 transition ${
                viewMode === 'ascii' ? 'bg-[#ff2d95] text-white' : 'text-[#a1a1b5] hover:text-white'
              }`}
            >
              Qiskit Text
            </button>
          </div>
        )}
      </div>

      {viewMode === 'svg' && operations.length > 0 ? (
        <div className="overflow-x-auto pb-2">
          <svg width={svgWidth} height={svgHeight} className="block">
            {/* Qubit wires */}
            {Array.from({ length: numQubits }, (_, q) => {
              const y = topPad + q * wireSpacing
              return (
                <g key={`wire-${q}`}>
                  <text x={14} y={y + 4} fill="#ff2d95" fontSize="12" fontFamily="JetBrains Mono, monospace">
                    q[{q}] |0⟩
                  </text>
                  <line x1={leftPad} y1={y} x2={svgWidth - 16} y2={y} stroke="rgba(255,255,255,0.22)" strokeWidth="1.5" />
                </g>
              )
            })}

            {/* Gate columns */}
            {operations.map((op, idx) => {
              const gate = (op.gate || '').toUpperCase()
              const cx = leftPad + 28 + idx * colWidth
              const targets = op.targets || []
              const controls = op.controls || []

              if ((gate === 'CX' || gate === 'CZ') && (controls.length > 0 || targets.length === 2)) {
                const cQ = controls.length > 0 ? controls[0] : targets[0]
                const tQ = controls.length > 0 ? targets[0] : targets[1]
                const cy = topPad + cQ * wireSpacing
                const ty = topPad + tQ * wireSpacing
                return (
                  <g key={`op-${idx}`}>
                    <line x1={cx} y1={cy} x2={cx} y2={ty} stroke="#39ff14" strokeWidth="2" />
                    <circle cx={cx} cy={cy} r={6} fill="#39ff14" />
                    {gate === 'CX' ? (
                      <>
                        <circle cx={cx} cy={ty} r={12} fill="#0a0a0f" stroke="#39ff14" strokeWidth="2" />
                        <line x1={cx - 7} y1={ty} x2={cx + 7} y2={ty} stroke="#39ff14" strokeWidth="2" />
                        <line x1={cx} y1={ty - 7} x2={cx} y2={ty + 7} stroke="#39ff14" strokeWidth="2" />
                      </>
                    ) : (
                      <circle cx={cx} cy={ty} r={7} fill="#ff00ff" stroke="#ffffff" strokeWidth="1.5" />
                    )}
                  </g>
                )
              }

              const tQ = targets[0] ?? 0
              const ty = topPad + tQ * wireSpacing
              const palette = GATE_COLORS[gate] || { bg: '#ff2d95', border: '#ffffff', text: '#ffffff' }
              const paramStr =
                op.params && op.params.length > 0 ? `${Number(op.params[0]).toFixed(2)}` : null

              return (
                <g key={`op-${idx}`}>
                  <rect
                    x={cx - 18}
                    y={ty - 15}
                    width={36}
                    height={30}
                    rx={6}
                    fill={palette.bg}
                    stroke={palette.border}
                    strokeWidth="1.5"
                  />
                  <text
                    x={cx}
                    y={paramStr ? ty - 1 : ty + 4}
                    textAnchor="middle"
                    fill={palette.text}
                    fontSize={gate === 'MEASURE' ? '10' : '12'}
                    fontWeight="700"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {gate === 'MEASURE' ? 'M' : gate}
                  </text>
                  {paramStr && (
                    <text
                      x={cx}
                      y={ty + 10}
                      textAnchor="middle"
                      fill={palette.text}
                      fontSize="8.5"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {paramStr}
                    </text>
                  )}
                </g>
              )
            })}
          </svg>
        </div>
      ) : (
        <pre className="overflow-x-auto rounded-lg bg-[#08080c] p-3 font-mono text-xs leading-relaxed text-[#39ff14]">
          {ascii || 'Circuit diagram unavailable.'}
        </pre>
      )}
    </div>
  )
}
