import React, { useEffect, useState } from 'react'
import { BrainCircuit, Play, Upload } from 'lucide-react'
import { api } from '../services/api'
import PlotlyChart from '../components/PlotlyChart'
import CodeBlock from '../components/CodeBlock'

export default function QuantumMLPage() {
  const [datasets, setDatasets] = useState([])
  const [datasetName, setDatasetName] = useState('moons')
  const [csvContent, setCsvContent] = useState(null)
  const [csvMeta, setCsvMeta] = useState(null)
  const [selectedFeatures, setSelectedFeatures] = useState([])
  const [targetColumn, setTargetColumn] = useState('')

  const [numQubits, setNumQubits] = useState(2)
  const [numLayers, setNumLayers] = useState(2)
  const [epochs, setEpochs] = useState(20)
  const [learningRate, setLearningRate] = useState(0.1)
  const [scaler, setScaler] = useState('minmax')
  const [compareClassical, setCompareClassical] = useState(true)

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState(null)

  useEffect(() => {
    api.getQMLDatasets().then((d) => setDatasets(d.datasets || [])).catch(() => {})
  }, [])

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setError('')
    try {
      const preview = await api.previewCSV(file)
      setCsvMeta(preview)
      setCsvContent(preview.csv_content)
      setDatasetName('custom')
      const cols = preview.columns || []
      if (cols.length >= 2) {
        setTargetColumn(cols[cols.length - 1])
        setSelectedFeatures(cols.slice(0, cols.length - 1))
      }
    } catch (err) {
      setError(err.message)
    }
  }

  const handleTrain = async () => {
    setLoading(true)
    setError('')
    try {
      const res = await api.trainQML({
        dataset_name: datasetName,
        csv_content: csvContent,
        feature_columns: selectedFeatures.length > 0 ? selectedFeatures : null,
        target_column: targetColumn || null,
        num_qubits: Number(numQubits),
        num_layers: Number(numLayers),
        epochs: Number(epochs),
        learning_rate: Number(learningRate),
        scaler,
        compare_classical: compareClassical,
      })
      setResult(res)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const toggleFeature = (col) => {
    setSelectedFeatures((prev) =>
      prev.includes(col) ? prev.filter((c) => c !== col) : [...prev, col]
    )
  }

  const qmlRes = result?.results

  return (
    <div className="relative z-10 mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">
          Quantum <span className="text-[#39ff14]">ML Studio</span> (VQC)
        </h1>
        <p className="mt-1 text-sm text-[#b2b2c6]">
          Train PennyLane + PyTorch Variational Quantum Classifiers and benchmark against Classical Neural Networks & SVMs.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-[#ff2d95]/50 bg-[#ff2d95]/10 px-4 py-3 text-xs text-[#ff2d95]">
          {error}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Configuration Panel */}
        <div className="glass-card space-y-4 rounded-2xl p-5 lg:col-span-4">
          <div>
            <label className="text-xs font-semibold uppercase tracking-wider text-[#ff2d95]">
              1. Dataset Source
            </label>
            <select
              value={datasetName}
              onChange={(e) => {
                setDatasetName(e.target.value)
                if (e.target.value !== 'custom') {
                  setCsvContent(null)
                  setCsvMeta(null)
                }
              }}
              className="mt-2 w-full rounded-xl border border-white/15 bg-[#0d0d15] px-3 py-2.5 text-sm text-white"
            >
              {datasets.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} ({d.samples} rows, {d.features} features)
                </option>
              ))}
              {csvMeta && <option value="custom">Uploaded: {csvMeta.filename}</option>}
            </select>

            <label className="mt-3 flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[#39ff14]/45 bg-[#39ff14]/5 px-4 py-3 text-xs font-semibold text-[#39ff14] hover:bg-[#39ff14]/15">
              <Upload className="h-4 w-4" />
              Upload Custom CSV Dataset
              <input type="file" accept=".csv" onChange={handleFileUpload} className="hidden" />
            </label>
          </div>

          {csvMeta && (
            <div className="rounded-xl border border-white/10 bg-[#0d0d14] p-3 text-xs space-y-2">
              <p className="font-semibold text-[#ffff00]">
                {csvMeta.filename} ({csvMeta.rows} rows)
              </p>
              <div>
                <span className="text-[#a1a1b5]">Target Column:</span>
                <select
                  value={targetColumn}
                  onChange={(e) => setTargetColumn(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-white/15 bg-[#141420] px-2 py-1 text-xs text-white"
                >
                  {csvMeta.columns.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div>
                <span className="text-[#a1a1b5]">Features:</span>
                <div className="mt-1 flex flex-wrap gap-1">
                  {csvMeta.columns
                    .filter((c) => c !== targetColumn)
                    .map((c) => (
                      <button
                        key={c}
                        onClick={() => toggleFeature(c)}
                        className={`rounded px-2 py-0.5 text-[11px] ${
                          selectedFeatures.includes(c)
                            ? 'bg-[#ff2d95] text-white'
                            : 'bg-white/10 text-[#a1a1b5]'
                        }`}
                      >
                        {c}
                      </button>
                    ))}
                </div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-[#b5b5c9]">Qubits (2–6)</label>
              <input
                type="number"
                min={2}
                max={6}
                value={numQubits}
                onChange={(e) => setNumQubits(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-white/15 bg-[#0c0c14] px-3 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="text-xs text-[#b5b5c9]">Ansatz Layers</label>
              <input
                type="number"
                min={1}
                max={5}
                value={numLayers}
                onChange={(e) => setNumLayers(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-white/15 bg-[#0c0c14] px-3 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="text-xs text-[#b5b5c9]">Epochs</label>
              <input
                type="number"
                min={5}
                max={60}
                value={epochs}
                onChange={(e) => setEpochs(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-white/15 bg-[#0c0c14] px-3 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="text-xs text-[#b5b5c9]">Learning Rate</label>
              <input
                type="number"
                step={0.02}
                min={0.01}
                max={0.5}
                value={learningRate}
                onChange={(e) => setLearningRate(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-white/15 bg-[#0c0c14] px-3 py-2 text-sm text-white"
              />
            </div>
          </div>

          <div>
            <label className="text-xs text-[#b5b5c9]">Feature Scaling</label>
            <select
              value={scaler}
              onChange={(e) => setScaler(e.target.value)}
              className="mt-1 w-full rounded-lg border border-white/15 bg-[#0c0c14] px-3 py-2 text-xs text-white"
            >
              <option value="minmax">MinMax Angle Scaling [0, π]</option>
              <option value="standard">StandardScaler + Angle Normalization</option>
            </select>
          </div>

          <label className="flex items-center gap-2 text-xs text-[#d6d6e8]">
            <input
              type="checkbox"
              checked={compareClassical}
              onChange={(e) => setCompareClassical(e.target.checked)}
              className="accent-[#39ff14]"
            />
            Compare against Classical Neural Network & SVM
          </label>

          <button
            onClick={handleTrain}
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#39ff14] to-[#ff2d95] py-3 text-sm font-bold text-[#0a0a0f] shadow-neon-green transition hover:brightness-110 disabled:opacity-50"
          >
            <Play className="h-4 w-4" />
            {loading ? 'Training Quantum Circuit...' : 'Train Quantum Classifier'}
          </button>
        </div>

        {/* Results Panel */}
        <div className="space-y-6 lg:col-span-8">
          {!qmlRes && !csvMeta && (
            <div className="glass-card flex min-h-[360px] flex-col items-center justify-center rounded-2xl p-8 text-center">
              <BrainCircuit className="h-14 w-14 text-[#39ff14] opacity-80" />
              <h3 className="mt-4 font-heading text-lg font-bold text-white">
                Ready to Train Variational Quantum Classifier
              </h3>
              <p className="mt-2 max-w-md text-xs text-[#a1a1b5]">
                Select a dataset or upload a CSV, configure qubits & entangling layers, then click Train
                to optimize quantum weights with PyTorch Adam and compare with classical baselines.
              </p>
            </div>
          )}

          {csvMeta && !qmlRes && (
            <div className="glass-card rounded-2xl p-5">
              <h3 className="font-heading text-sm font-bold text-[#ffff00]">Uploaded CSV Preview</h3>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left font-mono text-xs">
                  <thead>
                    <tr className="border-b border-white/10 text-[#ff2d95]">
                      {csvMeta.columns.map((c) => (
                        <th key={c} className="px-3 py-2">{c}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {csvMeta.preview.map((row, idx) => (
                      <tr key={idx} className="border-b border-white/5 text-[#d6d6e8]">
                        {csvMeta.columns.map((c) => (
                          <td key={c} className="px-3 py-1.5">{String(row[c])}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {qmlRes && (
            <>
              {/* Metrics Strip */}
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <div className="glass-card-green rounded-2xl p-4">
                  <p className="text-[11px] uppercase text-[#a1a1b5]">VQC Accuracy</p>
                  <p className="mt-1 font-display text-2xl font-bold text-[#39ff14]">
                    {(qmlRes.metrics.test_accuracy * 100).toFixed(1)}%
                  </p>
                </div>
                <div className="glass-card rounded-2xl p-4">
                  <p className="text-[11px] uppercase text-[#a1a1b5]">F1 Score</p>
                  <p className="mt-1 font-display text-2xl font-bold text-[#ff2d95]">
                    {qmlRes.metrics.f1_score}
                  </p>
                </div>
                <div className="glass-card rounded-2xl p-4">
                  <p className="text-[11px] uppercase text-[#a1a1b5]">Val Loss</p>
                  <p className="mt-1 font-display text-2xl font-bold text-[#ff6b00]">
                    {qmlRes.metrics.final_val_loss}
                  </p>
                </div>
                <div className="glass-card rounded-2xl p-4">
                  <p className="text-[11px] uppercase text-[#a1a1b5]">Best Classical</p>
                  <p className="mt-1 font-display text-2xl font-bold text-[#ffff00]">
                    {qmlRes.classical_comparison
                      ? `${(qmlRes.classical_comparison.best_classical_accuracy * 100).toFixed(1)}%`
                      : 'N/A'}
                  </p>
                </div>
              </div>

              {/* Training Curves & Comparison */}
              <div className="grid gap-4 md:grid-cols-2">
                {result.visualizations.map((viz, idx) => (
                  <div key={viz.id || idx} className="glass-card rounded-2xl p-4">
                    <PlotlyChart spec={viz} height={270} />
                  </div>
                ))}

                {/* Confusion Matrix Heatmap */}
                <div className="glass-card rounded-2xl p-4">
                  <PlotlyChart
                    height={270}
                    customData={[
                      {
                        type: 'heatmap',
                        z: qmlRes.confusion_matrix,
                        x: ['Pred 0', 'Pred 1'],
                        y: ['True 0', 'True 1'],
                        colorscale: [
                          [0, '#14141f'],
                          [0.5, '#ff2d95'],
                          [1, '#39ff14'],
                        ],
                        text: qmlRes.confusion_matrix.map((r) => r.map(String)),
                        texttemplate: '%{text}',
                        showscale: false,
                      },
                    ]}
                    customLayout={{
                      title: { text: 'VQC Confusion Matrix', font: { size: 14, color: '#f4f4f8' } },
                    }}
                  />
                </div>
              </div>

              {/* Dataset Preview Table */}
              {qmlRes.dataset_info?.preview_rows?.length > 0 && (
                <div className="glass-card rounded-2xl p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-heading text-sm font-bold text-[#ff00ff]">
                      Preprocessed Dataset ({qmlRes.dataset_info.source_label})
                    </h3>
                    <span className="text-xs text-[#39ff14]">{qmlRes.dataset_info.reduction_note}</span>
                  </div>
                  <div className="mt-3 overflow-x-auto">
                    <table className="w-full text-left font-mono text-xs">
                      <thead>
                        <tr className="border-b border-white/10 text-[#ff2d95]">
                          {Object.keys(qmlRes.dataset_info.preview_rows[0]).map((k) => (
                            <th key={k} className="px-2.5 py-1.5">{k}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {qmlRes.dataset_info.preview_rows.map((row, idx) => (
                          <tr key={idx} className="border-b border-white/5 text-[#d6d6e8]">
                            {Object.values(row).map((v, j) => (
                              <td key={j} className="px-2.5 py-1">{String(v)}</td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* PennyLane Circuit & Explanation */}
              <div className="glass-card rounded-2xl p-5">
                <h3 className="font-heading text-sm font-bold text-[#39ff14]">PennyLane Ansatz & Explanation</h3>
                <p className="mt-2 whitespace-pre-wrap text-xs leading-relaxed text-[#d6d6e8]">
                  {result.explanation}
                </p>
                <pre className="mt-3 overflow-x-auto rounded-xl bg-[#09090e] p-3 font-mono text-xs text-[#ff2d95]">
                  {qmlRes.circuit_diagram}
                </pre>
              </div>

              <CodeBlock code={qmlRes.code} filename="quantumsage_vqc.py" title="PennyLane + PyTorch VQC Code" />
            </>
          )}
        </div>
      </div>
    </div>
  )
}
