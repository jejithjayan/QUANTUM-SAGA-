import React from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  ArrowRight,
  Atom,
  Bot,
  BrainCircuit,
  Code2,
  Cpu,
  LineChart,
  Network,
  Sparkles,
  Zap,
} from 'lucide-react'

const FEATURES = [
  {
    title: 'Quantum Circuit Generation',
    desc: 'Describe Bell states, GHZ entanglement, QFT, or custom gates in plain English and execute on Qiskit AerSimulator.',
    icon: Cpu,
    to: '/workspace',
    accent: '#ff2d95',
  },
  {
    title: 'Quantum Machine Learning',
    desc: 'Train PennyLane + PyTorch Variational Quantum Classifiers on CSV datasets and benchmark against classical NNs.',
    icon: BrainCircuit,
    to: '/qml',
    accent: '#39ff14',
  },
  {
    title: 'QAOA Optimization',
    desc: 'Solve Max-Cut, Job Scheduling, and TSP problems with parameterized QAOA circuits and exact classical baselines.',
    icon: Network,
    to: '/optimization',
    accent: '#ff6b00',
  },
  {
    title: 'VQE Molecular Simulation',
    desc: 'Compute molecular ground-state energies and potential energy surfaces for H₂, HeH⁺, LiH, and BeH₂.',
    icon: Atom,
    to: '/vqe',
    accent: '#ff00ff',
  },
  {
    title: 'AI Code Assistant',
    desc: 'Generate, explain, debug, and safely validate Qiskit & PennyLane programs inside an AST-restricted sandbox.',
    icon: Code2,
    to: '/workspace',
    accent: '#ffff00',
  },
  {
    title: 'Quantum Result Analysis',
    desc: 'Interactive Plotly histograms, statevector probabilities, loss curves, and natural-language scientific insights.',
    icon: LineChart,
    to: '/assistant',
    accent: '#ff2d95',
  },
]

const STEPS = [
  { num: '01', title: 'Ask in Plain English', desc: 'Type any quantum task, circuit idea, dataset request, or conceptual question.' },
  { num: '02', title: 'AI Routes Your Task', desc: 'Intent Detection classifies your prompt and dispatches the specialized agent.' },
  { num: '03', title: 'Quantum Engine Executes', desc: 'Real Qiskit Aer, PennyLane, and PyTorch simulators compute authentic outputs.' },
  { num: '04', title: 'Receive Results & Insights', desc: 'Explore interactive Plotly visualizations, downloadable code, and clear explanations.' },
]

const TECH_STACK = ['Qiskit 2.x', 'Qiskit Aer', 'PennyLane', 'PyTorch', 'Llama 3.1 8B', 'FastAPI', 'MongoDB', 'React + Plotly']

export default function LandingPage() {
  return (
    <div className="relative z-10">
      {/* HERO SECTION */}
      <section className="mx-auto max-w-7xl px-4 pb-20 pt-14 sm:px-6 lg:pt-24">
        <div className="grid items-center gap-12 lg:grid-cols-12">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="lg:col-span-7"
          >
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-[#ff2d95]/40 bg-[#ff2d95]/10 px-4 py-1.5 text-xs font-medium text-[#ff2d95]">
              <Sparkles className="h-3.5 w-3.5 text-[#39ff14]" />
              Multi-Agent Quantum Computing Platform
            </div>

            <h1 className="font-display text-4xl font-black leading-tight tracking-tight sm:text-5xl lg:text-6xl">
              <span className="neon-gradient-text">QuantumSage</span>
              <span className="mt-2 block text-2xl font-bold text-white sm:text-3xl">
                Your AI Quantum Companion.
              </span>
            </h1>

            <p className="mt-6 max-w-2xl text-base leading-relaxed text-[#c4c4d8] sm:text-lg">
              Bridge natural language and real quantum simulation. Design circuits, train Variational
              Quantum Classifiers, solve QAOA combinatorial optimization, and simulate molecular
              ground-state energies—powered by Qiskit, PennyLane, PyTorch, and Llama 3.1.
            </p>

            <div className="mt-8 flex flex-wrap gap-4">
              <Link
                to="/assistant"
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#ff2d95] via-[#ff00ff] to-[#ff6b00] px-6 py-3.5 text-sm font-bold text-white shadow-neon-pink transition hover:scale-[1.02] hover:brightness-110"
              >
                <Bot className="h-4 w-4" />
                Launch Demo
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href="#features"
                className="inline-flex items-center gap-2 rounded-xl border border-[#39ff14]/50 bg-[#39ff14]/10 px-6 py-3.5 text-sm font-semibold text-[#39ff14] transition hover:bg-[#39ff14]/20"
              >
                <Zap className="h-4 w-4" />
                Explore Features
              </a>
            </div>
          </motion.div>

          {/* Animated Quantum Orbital Graphic (strictly no blue) */}
          <motion.div
            initial={{ opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.7 }}
            className="lg:col-span-5"
          >
            <div className="glass-card relative mx-auto flex aspect-square max-w-md items-center justify-center rounded-3xl p-8">
              <svg viewBox="0 0 320 320" className="h-full w-full">
                <defs>
                  <linearGradient id="qsGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#ff2d95" />
                    <stop offset="50%" stopColor="#ff00ff" />
                    <stop offset="100%" stopColor="#ff6b00" />
                  </linearGradient>
                </defs>
                <circle cx="160" cy="160" r="118" fill="none" stroke="rgba(255,45,149,0.22)" strokeWidth="1.5" strokeDasharray="6 6" />
                <ellipse
                  cx="160"
                  cy="160"
                  rx="115"
                  ry="42"
                  fill="none"
                  stroke="#ff2d95"
                  strokeWidth="2"
                  transform="rotate(-28 160 160)"
                />
                <ellipse
                  cx="160"
                  cy="160"
                  rx="115"
                  ry="42"
                  fill="none"
                  stroke="#39ff14"
                  strokeWidth="2"
                  transform="rotate(32 160 160)"
                />
                <ellipse
                  cx="160"
                  cy="160"
                  rx="115"
                  ry="42"
                  fill="none"
                  stroke="#ff6b00"
                  strokeWidth="1.8"
                  transform="rotate(88 160 160)"
                />
                <circle cx="160" cy="160" r="30" fill="url(#qsGrad)" />
                <text x="160" y="165" textAnchor="middle" fill="#ffffff" fontSize="14" fontWeight="800" fontFamily="Orbitron, sans-serif">
                  |ψ⟩
                </text>
                <circle cx="255" cy="112" r="7" fill="#39ff14" />
                <circle cx="72" cy="212" r="7" fill="#ffff00" />
                <circle cx="160" cy="44" r="6" fill="#ff00ff" />
              </svg>
              <div className="absolute bottom-4 left-4 right-4 flex justify-between rounded-xl border border-white/10 bg-[#0a0a0f]/80 px-4 py-2 text-[11px] font-mono">
                <span className="text-[#39ff14]">AerSimulator: READY</span>
                <span className="text-[#ff2d95]">PennyLane: ACTIVE</span>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* FEATURES */}
      <section id="features" className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <div className="mb-12 text-center">
          <h2 className="font-display text-3xl font-bold text-white sm:text-4xl">
            Full-Spectrum <span className="text-[#ff2d95]">Quantum Modules</span>
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-sm text-[#b4b4c8]">
            Every module executes real quantum simulations and benchmarks on the FastAPI backend.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ title, desc, icon: Icon, to, accent }, idx) => (
            <motion.div
              key={title}
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: idx * 0.06 }}
            >
              <Link
                to={to}
                className="glass-card group flex h-full flex-col justify-between rounded-2xl p-6 transition-all hover:-translate-y-1 hover:border-[#39ff14]/50"
              >
                <div>
                  <div
                    className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-xl border"
                    style={{
                      borderColor: `${accent}55`,
                      backgroundColor: `${accent}18`,
                      color: accent,
                    }}
                  >
                    <Icon className="h-6 w-6" />
                  </div>
                  <h3 className="font-heading text-lg font-bold text-white group-hover:text-[#39ff14]">
                    {title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#b2b2c6]">{desc}</p>
                </div>
                <div className="mt-5 flex items-center gap-1.5 text-xs font-semibold text-[#ff2d95]">
                  Open Studio <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                </div>
              </Link>
            </motion.div>
          ))}
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <div className="glass-card rounded-3xl p-8 sm:p-10">
          <h2 className="font-display text-2xl font-bold text-white sm:text-3xl">
            How <span className="text-[#39ff14]">QuantumSage</span> Works
          </h2>
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((s) => (
              <div key={s.num} className="rounded-2xl border border-white/10 bg-[#0d0d14]/80 p-5">
                <span className="font-display text-2xl font-black text-[#ff6b00]">{s.num}</span>
                <h3 className="mt-3 font-heading text-base font-bold text-white">{s.title}</h3>
                <p className="mt-2 text-xs leading-relaxed text-[#b2b2c6]">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* TECH STACK */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-[#ff00ff]">
            Powered By Modern Quantum & AI Stack
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            {TECH_STACK.map((tech) => (
              <span
                key={tech}
                className="rounded-full border border-[#ff2d95]/30 bg-[#141420] px-4 py-2 font-mono text-xs font-medium text-[#e4e4f4]"
              >
                {tech}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="mt-12 border-t border-[#ff2d95]/20 bg-[#08080c]/90 py-10">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-6 px-4 sm:flex-row sm:px-6">
          <div>
            <span className="font-display text-lg font-bold neon-gradient-text">QuantumSage</span>
            <p className="mt-1 text-xs text-[#8f8fa6]">Your AI Quantum Companion · Built with Qiskit, PennyLane & FastAPI</p>
          </div>
          <div className="flex flex-wrap justify-center gap-5 text-xs text-[#b5b5c9]">
            <Link to="/assistant" className="hover:text-[#ff2d95]">AI Assistant</Link>
            <Link to="/workspace" className="hover:text-[#39ff14]">Circuit Lab</Link>
            <Link to="/qml" className="hover:text-[#ff6b00]">Quantum ML</Link>
            <Link to="/optimization" className="hover:text-[#ffff00]">QAOA Studio</Link>
            <Link to="/vqe" className="hover:text-[#ff00ff]">Molecular VQE</Link>
            <Link to="/dashboard" className="hover:text-[#ff2d95]">Dashboard</Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
