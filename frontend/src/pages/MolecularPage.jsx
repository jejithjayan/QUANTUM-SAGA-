import React, { useEffect, useState } from 'react'
import { Atom, CheckCircle2, Play } from 'lucide-react'
import { api } from '../services/api'
import PlotlyChart from '../components/PlotlyChart'
import CircuitVisualizer from '../components/CircuitVisualizer'
import CodeBlock from '../components/CodeBlock'

export default function MolecularPage() {
  const [molecules, setMolecules] = useState([])
  const [molecule, setMolecule] = useState('H2')
  const [bondLength, setBondLength] = useState(0.735)
  const [ansatz, setAnsatz] = useState('RealAmplitudes')
  const [optimizer, setOptimizer] = useState('COBYLA')
  const [reps, setReps] = useState(2)
  const [maxiter, setMaxiter] = useState(60)
  const [computePes, setComputePes] = useState(true)

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState(null)

  useEffect(() => {
    api.getMolecules().then((d) => setMolecules(d.molecules || [])).catch(() => {})
  }, [])

  const handleMoleculeChange = (molId) => {
    setMolecule(molId)
    const found = molecules.find((m) => m.id === molId)
    if (found) setBondLength(found.equilibrium_bond)
  }

  const handleRunVQE = async () => {
    setLoading(true)
    setError('')
    try {
      const res = await api.runVQE({
        molecule,
        bond_length: Number(bondLength),
        ansatz,
        optimizer,
        reps: Number(reps),
        maxiter: Number(maxiter),
        compute_pes: computePes,
      })
      setResult(res)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const vqeRes = result?.results

  return (
    <div className="relative z-10 mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">
          Molecular <span className="text-[#ff00ff]">VQE Simulator</span>
        </h1>
        <p className="mt-1 text-sm text-[#b2b2c6]">
          Estimate molecular ground-state energies with Variational Quantum Eigensolver and compare against Exact FCI diagonalization.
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
            <label className="text-xs font-semibold uppercase tracking-wider text-[#ff00ff]">
              Select Molecule
            </label>
            <select
              value={molecule}
              onChange={(e) => handleMoleculeChange(e.target.value)}
              className="mt-2 w-full rounded-xl border border-white/15 bg-[#0d0d15] px-3 py-2.5 text-sm text-white"
            >
              {molecules.length > 0 ? (
                molecules.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.num_qubits} qubits)
                  </option>
                ))
              ) : (
                <>
                  <option value="H2">Hydrogen Molecule (H₂)</option>
                  <option value="HeH+">Helium Hydride Ion (HeH⁺)</option>
                  <option value="LiH">Lithium Hydride (LiH)</option>
                  <option value="BeH2">Beryllium Hydride (BeH₂)</option>
                </>
              )}
            </select>
          </div>

          <div>
            <div className="flex justify-between text-xs text-[#b5b5c9]">
              <span>Interatomic Bond Length</span>
              <span className="font-mono font-bold text-[#39ff14]">{bondLength} Å</span>
            </div>
            <input
              type="range"
              min={0.4}
              max={2.6}
              step={0.025}
              value={bondLength}
              onChange={(e) => setBondLength(Number(e.target.value))}
              className="mt-2 w-full accent-[#ff00ff]"
            />
          </div>

          <div>
            <label className="text-xs text-[#b5b5c9]">Variational Ansatz</label>
            <select
              value={ansatz}
              onChange={(e) => setAnsatz(e.target.value)}
              className="mt-1 w-full rounded-lg border border-white/15 bg-[#0c0c14] px-3 py-2 text-xs text-white"
            >
              <option value="RealAmplitudes">RealAmplitudes (Hardware-Efficient)</option>
              <option value="EfficientSU2">EfficientSU2 (RY + RZ Entangling)</option>
              <option value="TwoLocal">TwoLocal</option>
              <option value="UCCSD-inspired">UCCSD-inspired Paired Excitation</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-[#b5b5c9]">Optimizer</label>
              <select
                value={optimizer}
                onChange={(e) => setOptimizer(e.target.value)}
                className="mt-1 w-full rounded-lg border border-white/15 bg-[#0c0c14] px-2 py-2 text-xs text-white"
              >
                <option value="COBYLA">COBYLA</option>
                <option value="SLSQP">SLSQP</option>
                <option value="SPSA">SPSA</option>
              </select>
            </div>
            <div>
              <label className="text-xs text-[#b5b5c9]">Ansatz Reps</label>
              <input
                type="number"
                min={1}
                max={4}
                value={reps}
                onChange={(e) => setReps(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-white/15 bg-[#0c0c14] px-3 py-2 text-sm text-white"
              />
            </div>
          </div>

          <div>
            <label className="text-xs text-[#b5b5c9]">Max Optimizer Iterations</label>
            <input
              type="number"
              min={15}
              max={120}
              value={maxiter}
              onChange={(e) => setMaxiter(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-white/15 bg-[#0c0c14] px-3 py-2 text-sm text-white"
            />
          </div>

          <label className="flex items-center gap-2 text-xs text-[#d6d6e8]">
            <input
              type="checkbox"
              checked={computePes}
              onChange={(e) => setComputePes(e.target.checked)}
              className="accent-[#ff00ff]"
            />
            Compute Potential Energy Surface (Dissociation Curve)
          </label>

          <button
            onClick={handleRunVQE}
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#ff00ff] to-[#ff2d95] py-3 text-sm font-bold text-white shadow-neon-magenta transition hover:brightness-110 disabled:opacity-50"
          >
            <Play className="h-4 w-4" />
            {loading ? 'Running VQE Simulation...' : 'Compute Ground-State Energy'}
          </button>
        </div>

        {/* Results */}
        <div className="space-y-6 lg:col-span-8">
          {!vqeRes ? (
            <div className="glass-card flex min-h-[360px] flex-col items-center justify-center rounded-2xl p-8 text-center">
              <Atom className="h-14 w-14 text-[#ff00ff] opacity-85" />
              <h3 className="mt-4 font-heading text-lg font-bold text-white">
                Molecular Electronic Structure VQE
              </h3>
              <p className="mt-2 max-w-md text-xs text-[#a1a1b5]">
                Choose a molecule and bond distance, select an ansatz, and run VQE to minimize the
                Rayleigh-Ritz energy expectation value against exact diagonalization.
              </p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <div className="glass-card-green rounded-2xl p-4">
                  <p className="text-[11px] uppercase text-[#a1a1b5]">VQE Energy</p>
                  <p className="mt-1 font-mono text-lg font-bold text-[#39ff14]">
                    {vqeRes.energies.vqe_energy_hartree} Ha
                  </p>
                </div>
                <div className="glass-card rounded-2xl p-4">
                  <p className="text-[11px] uppercase text-[#a1a1b5]">Exact FCI</p>
                  <p className="mt-1 font-mono text-lg font-bold text-[#ff2d95]">
                    {vqeRes.energies.exact_fci_energy_hartree} Ha
                  </p>
                </div>
                <div className="glass-card rounded-2xl p-4">
                  <p className="text-[11px] uppercase text-[#a1a1b5]">Hartree-Fock</p>
                  <p className="mt-1 font-mono text-lg font-bold text-[#ffff00]">
                    {vqeRes.energies.hartree_fock_energy_hartree} Ha
                  </p>
                </div>
                <div className="glass-card rounded-2xl p-4">
                  <p className="text-[11px] uppercase text-[#a1a1b5]">Error vs Exact</p>
                  <p className="mt-1 font-mono text-lg font-bold text-[#ff6b00]">
                    {vqeRes.energies.error_kcal_mol} kcal/mol
                  </p>
                </div>
              </div>

              {vqeRes.energies.chemical_accuracy_achieved && (
                <div className="flex items-center gap-2 rounded-xl border border-[#39ff14]/40 bg-[#39ff14]/10 px-4 py-2.5 text-xs font-semibold text-[#39ff14]">
                  <CheckCircle2 className="h-4 w-4" />
                  Chemical Accuracy Achieved (error ≤ 1.6 kcal/mol relative to Exact FCI)!
                </div>
              )}

              <div className="grid gap-4 md:grid-cols-2">
                {result.visualizations.map((viz, idx) => (
                  <div key={viz.id || idx} className="glass-card rounded-2xl p-4">
                    <PlotlyChart spec={viz} height={275} />
                  </div>
                ))}
              </div>

              {/* Pauli Hamiltonian Terms */}
              <div className="glass-card rounded-2xl p-5">
                <h3 className="font-heading text-sm font-bold text-[#ff2d95]">
                  Mapped Qubit Hamiltonian ({vqeRes.molecule_info.basis})
                </h3>
                <div className="mt-3 flex flex-wrap gap-2">
                  {vqeRes.hamiltonian_terms.map((t, i) => (
                    <span
                      key={i}
                      className="rounded-lg border border-white/10 bg-[#0d0d14] px-2.5 py-1 font-mono text-xs text-[#e4e4f4]"
                    >
                      {t.coeff >= 0 ? `+${t.coeff}` : t.coeff} · <span className="text-[#39ff14]">{t.pauli}</span>
                    </span>
                  ))}
                </div>
              </div>

              <CircuitVisualizer circuitData={result.circuit_data} />

              <div className="glass-card rounded-2xl p-5">
                <h3 className="font-heading text-sm font-bold text-[#39ff14]">Scientific Interpretation</h3>
                <p className="mt-2 whitespace-pre-wrap text-xs leading-relaxed text-[#d6d6e8]">
                  {result.explanation}
                </p>
              </div>

              <CodeBlock code={vqeRes.code} filename={`vqe_${molecule.toLowerCase()}.py`} title="VQE Qiskit Code" />
            </>
          )}
        </div>
      </div>
    </div>
  )
}
