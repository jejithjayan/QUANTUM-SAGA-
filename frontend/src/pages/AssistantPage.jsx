import React, { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import {
  Activity,
  Bot,
  CheckCircle2,
  Cpu,
  Download,
  GraduationCap,
  HeartHandshake,
  MessageSquarePlus,
  Plus,
  Send,
  Sliders,
  Sparkles,
  Trash2,
  User,
  X,
} from 'lucide-react'
import { api } from '../services/api'
import { useAuth } from '../context/AuthContext'
import CodeBlock from '../components/CodeBlock'
import CircuitVisualizer from '../components/CircuitVisualizer'
import PlotlyChart from '../components/PlotlyChart'

const EXAMPLE_PROMPTS = [
  'Hey! How is your day going?',
  'Solve x^2 - 5x + 6 = 0',
  'Derivative of x^3 + 2x^2 - 5x',
  'Generate a Bell state.',
  'Solve a Max-Cut problem.',
  'Build a quantum classifier.',
  'Explain the VQE algorithm.',
  'Compare a classical neural network with a quantum classifier.',
]

function FormattedText({ text }) {
  if (!text) return null
  const lines = String(text).split('\n')
  return (
    <div className="space-y-1.5 text-sm leading-relaxed">
      {lines.map((line, i) => {
        if (!line.trim()) return <div key={i} className="h-1" />
        const parts = line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g)
        return (
          <p key={i}>
            {parts.map((part, j) => {
              if (part.startsWith('**') && part.endsWith('**')) {
                return (
                  <strong key={j} className="font-semibold text-white">
                    {part.slice(2, -2)}
                  </strong>
                )
              }
              if (part.startsWith('`') && part.endsWith('`')) {
                return (
                  <code
                    key={j}
                    className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs text-[#39ff14]"
                  >
                    {part.slice(1, -1)}
                  </code>
                )
              }
              return <React.Fragment key={j}>{part}</React.Fragment>
            })}
          </p>
        )
      })}
    </div>
  )
}

export default function AssistantPage() {
  const { isAuthenticated } = useAuth()
  const [persona, setPersona] = useState({
    assistant_name: 'Sage',
    tone: 'casual',
    user_nickname: '',
    custom_instructions:
      'Talk naturally like a friendly, smart companion. Keep everyday conversation relaxed, warm, and human.',
  })
  const [trainedExamples, setTrainedExamples] = useState([])
  const [showTrainPanel, setShowTrainPanel] = useState(false)

  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content: "Hey! I'm Sage. Wanna just chat, work through some math, or build something quantum today?",
      intent: 'GENERAL_QUESTION',
      agent: 'Sage',
      execution_status: 'ready',
    },
  ])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [conversationId, setConversationId] = useState(null)
  const [conversations, setConversations] = useState([])
  const [llmInfo, setLlmInfo] = useState(null)

  // Training Studio form state
  const [trainPrompt, setTrainPrompt] = useState('')
  const [trainReply, setTrainReply] = useState('')
  const [trainStatus, setTrainStatus] = useState('')
  const [inlineTeachIdx, setInlineTeachIdx] = useState(null)
  const [inlineTeachText, setInlineTeachText] = useState('')

  const bottomRef = useRef(null)

  const loadTrainingState = async () => {
    try {
      const data = await api.getTrainingState()
      if (data.persona) setPersona(data.persona)
      setTrainedExamples(data.examples || [])
    } catch {
      // ignore initial load error
    }
  }

  useEffect(() => {
    api.llmStatus().then(setLlmInfo).catch(() => {})
    loadTrainingState()
    if (isAuthenticated) {
      api.listConversations().then((d) => setConversations(d.conversations || [])).catch(() => {})
    }
  }, [isAuthenticated])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, loading])

  const loadConversation = async (id) => {
    try {
      const data = await api.getConversation(id)
      setConversationId(data.id)
      setMessages(data.messages || [])
      setError('')
    } catch (err) {
      setError(err.message)
    }
  }

  const startNewChat = () => {
    setConversationId(null)
    setError('')
    setInlineTeachIdx(null)
    setMessages([
      {
        role: 'assistant',
        content: `Fresh chat started! What's on your mind${persona.user_nickname ? `, ${persona.user_nickname}` : ''}?`,
        intent: 'GENERAL_QUESTION',
        agent: persona.assistant_name || 'Sage',
        execution_status: 'ready',
      },
    ])
  }

  const handleDeleteConv = async (e, id) => {
    e.stopPropagation()
    try {
      await api.deleteConversation(id)
      setConversations((prev) => prev.filter((c) => c.id !== id))
      if (conversationId === id) startNewChat()
    } catch (err) {
      setError(err.message)
    }
  }

  const sendPrompt = async (promptText) => {
    const text = (promptText ?? input).trim()
    if (!text || loading) return

    setError('')
    setInput('')
    setInlineTeachIdx(null)
    const recentHistory = messages.slice(-10).map((m) => ({ role: m.role, content: m.content }))
    setMessages((prev) => [...prev, { role: 'user', content: text }])
    setLoading(true)

    try {
      const res = await api.sendChat({
        message: text,
        conversation_id: conversationId,
        history: recentHistory,
      })

      if (res.conversation_id) {
        setConversationId(res.conversation_id)
        if (isAuthenticated) {
          api.listConversations().then((d) => setConversations(d.conversations || [])).catch(() => {})
        }
      }

      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: res.content,
          intent: res.intent,
          agent: res.agent,
          execution_status: res.execution_status,
          code: res.code,
          circuit_data: res.circuit_data,
          results: res.results,
          visualizations: res.visualizations,
          explanation: res.explanation,
          metadata: res.metadata,
        },
      ])
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const handleSavePersona = async (e) => {
    e.preventDefault()
    setTrainStatus('')
    try {
      const res = await api.savePersona(persona)
      if (res.persona) setPersona(res.persona)
      setTrainStatus('Personality & connection preferences saved!')
    } catch (err) {
      setTrainStatus(err.message)
    }
  }

  const handleAddTraining = async (e) => {
    e.preventDefault()
    if (!trainPrompt.trim() || !trainReply.trim()) return
    setTrainStatus('')
    try {
      await api.addTrainingExample({
        user_prompt: trainPrompt,
        ideal_response: trainReply,
        tags: ['custom'],
        source: 'manual',
      })
      setTrainPrompt('')
      setTrainReply('')
      setTrainStatus('Trained! Ask me that in chat now.')
      await loadTrainingState()
    } catch (err) {
      setTrainStatus(err.message)
    }
  }

  const handleDeleteTraining = async (id) => {
    try {
      await api.deleteTrainingExample(id)
      setTrainedExamples((prev) => prev.filter((ex) => ex.id !== id))
    } catch (err) {
      setTrainStatus(err.message)
    }
  }

  const handleSaveInlineTeach = async (msgIdx) => {
    if (!inlineTeachText.trim()) return
    // Find the preceding user message
    let prevUserMsg = ''
    for (let i = msgIdx - 1; i >= 0; i--) {
      if (messages[i].role === 'user') {
        prevUserMsg = messages[i].content
        break
      }
    }
    if (!prevUserMsg) return
    try {
      await api.addTrainingExample({
        user_prompt: prevUserMsg,
        ideal_response: inlineTeachText.trim(),
        tags: ['correction'],
        source: 'correction',
      })
      setMessages((prev) =>
        prev.map((m, i) =>
          i === msgIdx
            ? {
                ...m,
                content: inlineTeachText.trim(),
                metadata: { ...(m.metadata || {}), matched_training: true },
              }
            : m
        )
      )
      setInlineTeachIdx(null)
      setInlineTeachText('')
      await loadTrainingState()
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <div className="relative z-10 mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Sidebar: History + Examples */}
        <aside className="glass-card flex flex-col justify-between rounded-2xl p-4 lg:col-span-3 lg:h-[calc(100vh-7.5rem)]">
          <div className="overflow-y-auto pr-1">
            <button
              onClick={startNewChat}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#ff2d95] to-[#ff6b00] px-4 py-2.5 text-xs font-bold text-white shadow-neon-pink transition hover:brightness-110"
            >
              <MessageSquarePlus className="h-4 w-4" />
              New Chat
            </button>

            <button
              onClick={() => setShowTrainPanel((v) => !v)}
              className={`mt-2.5 flex w-full items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold transition ${
                showTrainPanel
                  ? 'border-[#39ff14] bg-[#39ff14] text-[#0a0a0f]'
                  : 'border-[#39ff14]/45 bg-[#39ff14]/10 text-[#39ff14] hover:bg-[#39ff14]/20'
              }`}
            >
              <GraduationCap className="h-4 w-4" />
              Train AI ({trainedExamples.length})
            </button>

            <div className="mt-4 rounded-xl border border-white/10 bg-[#0d0d15] p-3 text-xs">
              <div className="flex items-center justify-between text-[#a1a1b5]">
                <span>Companion</span>
                <span className="inline-flex h-2 w-2 rounded-full bg-[#39ff14]" />
              </div>
              <p className="mt-1 font-medium text-white">
                {persona.assistant_name} · <span className="text-[#39ff14]">{persona.tone}</span>
              </p>
              <p className="mt-0.5 font-mono text-[10px] text-[#8f8fa6]">
                {llmInfo?.ollama?.available ? `Llama 3.1 (${llmInfo.active_mode})` : 'SymPy + Trained Memory Active'}
              </p>
            </div>

            <div className="mt-5">
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#ff2d95]">
                Try Asking
              </h3>
              <div className="mt-2 flex flex-col gap-1.5">
                {EXAMPLE_PROMPTS.map((p) => (
                  <button
                    key={p}
                    onClick={() => {
                      setShowTrainPanel(false)
                      sendPrompt(p)
                    }}
                    disabled={loading}
                    className="rounded-xl border border-white/10 bg-[#12121d] px-3 py-2 text-left text-xs text-[#d6d6e8] transition hover:border-[#39ff14]/50 hover:text-[#39ff14] disabled:opacity-50"
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>

            {isAuthenticated && (
              <div className="mt-6">
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#ff00ff]">
                  Conversation History
                </h3>
                <div className="mt-2 flex flex-col gap-1.5">
                  {conversations.length === 0 && (
                    <p className="text-xs text-[#7d7d96]">No saved chats yet.</p>
                  )}
                  {conversations.map((c) => (
                    <div
                      key={c.id}
                      onClick={() => {
                        setShowTrainPanel(false)
                        loadConversation(c.id)
                      }}
                      className={`group flex cursor-pointer items-center justify-between rounded-lg px-2.5 py-2 text-xs transition ${
                        conversationId === c.id
                          ? 'border border-[#ff2d95]/50 bg-[#ff2d95]/15 text-white'
                          : 'text-[#b5b5c9] hover:bg-white/5'
                      }`}
                    >
                      <span className="truncate pr-2">{c.title}</span>
                      <button
                        onClick={(e) => handleDeleteConv(e, c.id)}
                        className="opacity-60 hover:text-[#ff2d95] group-hover:opacity-100"
                        title="Delete conversation"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {!isAuthenticated && (
            <p className="mt-4 rounded-xl border border-[#ffff00]/25 bg-[#ffff00]/5 p-2.5 text-[11px] text-[#ffff00]">
              Tip: Training works right away! Sign in anytime to keep personal history per account.
            </p>
          )}
        </aside>

        {/* Main Chat OR Train AI Studio */}
        <section className="glass-card flex flex-col rounded-2xl lg:col-span-9 lg:h-[calc(100vh-7.5rem)]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-5 py-3.5">
            <div className="flex items-center gap-2.5">
              {showTrainPanel ? (
                <GraduationCap className="h-5 w-5 text-[#39ff14]" />
              ) : (
                <Sparkles className="h-5 w-5 text-[#ff2d95]" />
              )}
              <div>
                <h1 className="font-display text-sm font-bold text-white sm:text-base">
                  {showTrainPanel ? `Train ${persona.assistant_name} — Memory & Connection Studio` : `${persona.assistant_name} · AI Companion`}
                </h1>
                <p className="text-[11px] text-[#9b9bb4]">
                  {showTrainPanel
                    ? 'Teach custom replies, set personality & nickname, and export Llama 3.1 JSONL training data.'
                    : 'Natural conversation, step-by-step math, coding, and real quantum simulations.'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowTrainPanel((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#ff2d95]/40 bg-[#ff2d95]/10 px-3 py-1 text-[11px] font-semibold text-[#ff2d95] hover:bg-[#ff2d95]/20"
              >
                {showTrainPanel ? (
                  <>
                    <X className="h-3.5 w-3.5" /> Back to Chat
                  </>
                ) : (
                  <>
                    <Sliders className="h-3.5 w-3.5" /> Customize & Train
                  </>
                )}
              </button>
            </div>
          </div>

          {showTrainPanel ? (
            /* TRAIN AI PANEL */
            <div className="flex-1 space-y-6 overflow-y-auto p-5">
              {trainStatus && (
                <div className="rounded-xl border border-[#39ff14]/45 bg-[#39ff14]/10 px-4 py-2.5 text-xs font-medium text-[#39ff14]">
                  {trainStatus}
                </div>
              )}

              <div className="grid gap-6 md:grid-cols-2">
                {/* Personality & Connection */}
                <form onSubmit={handleSavePersona} className="space-y-3 rounded-2xl border border-white/10 bg-[#0d0d15] p-4">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#ff2d95]">
                    <HeartHandshake className="h-4 w-4" /> Personality & Connection
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[11px] text-[#a1a1b5]">Assistant Name</label>
                      <input
                        type="text"
                        value={persona.assistant_name}
                        onChange={(e) => setPersona({ ...persona, assistant_name: e.target.value })}
                        className="mt-1 w-full rounded-lg border border-white/15 bg-[#141420] px-3 py-2 text-xs text-white"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-[#a1a1b5]">Call You (Nickname)</label>
                      <input
                        type="text"
                        placeholder="e.g. Alex"
                        value={persona.user_nickname}
                        onChange={(e) => setPersona({ ...persona, user_nickname: e.target.value })}
                        className="mt-1 w-full rounded-lg border border-white/15 bg-[#141420] px-3 py-2 text-xs text-white"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-[11px] text-[#a1a1b5]">Conversation Style</label>
                    <select
                      value={persona.tone}
                      onChange={(e) => setPersona({ ...persona, tone: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-white/15 bg-[#141420] px-3 py-2 text-xs text-white"
                    >
                      <option value="casual">Casual Friend (warm, natural, human)</option>
                      <option value="study_buddy">Warm Study Buddy (encouraging & clear)</option>
                      <option value="concise">Direct & Concise</option>
                      <option value="researcher">Deep Technical</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-[11px] text-[#a1a1b5]">Custom Instructions / Vibe</label>
                    <textarea
                      rows={3}
                      value={persona.custom_instructions}
                      onChange={(e) => setPersona({ ...persona, custom_instructions: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-white/15 bg-[#141420] p-2.5 text-xs text-white"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full rounded-xl bg-gradient-to-r from-[#ff2d95] to-[#ff6b00] py-2.5 text-xs font-bold text-white"
                  >
                    Save Personality
                  </button>
                </form>

                {/* Teach Q&A Pair */}
                <form onSubmit={handleAddTraining} className="space-y-3 rounded-2xl border border-white/10 bg-[#0d0d15] p-4">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#39ff14]">
                    <Plus className="h-4 w-4" /> Teach New Reply / Memory
                  </div>
                  <p className="text-[11px] text-[#9b9bb4]">
                    Teach facts about you, custom jokes, study notes, or preferred replies. Use{' '}
                    <code className="text-[#39ff14]">{'{name}'}</code> to insert your nickname.
                  </p>

                  <div>
                    <label className="text-[11px] text-[#a1a1b5]">When I say...</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. what's my favorite coffee?"
                      value={trainPrompt}
                      onChange={(e) => setTrainPrompt(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-white/15 bg-[#141420] px-3 py-2 text-xs text-white"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] text-[#a1a1b5]">You should reply...</label>
                    <textarea
                      rows={4}
                      required
                      placeholder="e.g. Iced caramel latte—extra shot when we're grinding late-night code!"
                      value={trainReply}
                      onChange={(e) => setTrainReply(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-white/15 bg-[#141420] p-2.5 text-xs text-white"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full rounded-xl bg-gradient-to-r from-[#39ff14] to-[#ffff00] py-2.5 text-xs font-bold text-[#0a0a0f]"
                  >
                    Train This Example
                  </button>
                </form>
              </div>

              {/* Learned Memory Table */}
              <div className="rounded-2xl border border-white/10 bg-[#0d0d15] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-heading text-sm font-bold text-white">
                    Trained Knowledge & Conversation Pairs ({trainedExamples.length})
                  </h3>
                  <a
                    href="/api/training/export-jsonl"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#ff00ff]/45 bg-[#ff00ff]/10 px-3 py-1.5 text-[11px] font-semibold text-[#ff00ff] hover:bg-[#ff00ff]/20"
                  >
                    <Download className="h-3.5 w-3.5" /> Export JSONL (Llama 3.1)
                  </a>
                </div>

                {trainedExamples.length === 0 ? (
                  <p className="mt-3 text-xs text-[#9b9bb4]">
                    No custom examples yet. Add one above or click &quot;Teach&quot; under any chat message!
                  </p>
                ) : (
                  <div className="mt-3 space-y-2">
                    {trainedExamples.map((ex) => (
                      <div
                        key={ex.id}
                        className="flex items-start justify-between gap-3 rounded-xl border border-white/10 bg-[#12121c] p-3 text-xs"
                      >
                        <div className="space-y-1">
                          <p className="font-semibold text-[#ff2d95]">User: {ex.user_prompt}</p>
                          <p className="text-[#e2e2f2]">Reply: {ex.ideal_response}</p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <button
                            onClick={() => {
                              setShowTrainPanel(false)
                              sendPrompt(ex.user_prompt)
                            }}
                            className="rounded-md border border-[#39ff14]/40 px-2 py-1 text-[10px] text-[#39ff14] hover:bg-[#39ff14]/15"
                          >
                            Test
                          </button>
                          <button
                            onClick={() => handleDeleteTraining(ex.id)}
                            className="rounded-md p-1 text-[#ff2d95] hover:bg-[#ff2d95]/15"
                            title="Delete"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* CHAT MESSAGES */
            <>
              <div className="flex-1 space-y-4 overflow-y-auto p-5">
                {messages.map((msg, idx) => {
                  const isCasual = msg.intent === 'GENERAL_QUESTION' || !msg.intent
                  return (
                    <motion.div
                      key={idx}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                    >
                      {msg.role === 'assistant' && (
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#ff2d95]/50 bg-[#ff2d95]/15 text-[#ff2d95]">
                          <Bot className="h-4 w-4" />
                        </div>
                      )}

                      <div
                        className={`space-y-3 rounded-2xl p-4 ${
                          msg.role === 'user'
                            ? 'max-w-xl border border-[#ff6b00]/40 bg-gradient-to-br from-[#ff2d95]/20 to-[#ff6b00]/15 text-white'
                            : isCasual
                            ? 'max-w-2xl border border-white/10 bg-[#12121b]/95 text-[#e9e9f4]'
                            : 'w-full max-w-4xl border border-white/10 bg-[#101019]/90 text-[#e9e9f4]'
                        }`}
                      >
                        {/* Clean minimal header for casual chat vs full technical badges for quantum/math */}
                        {msg.role === 'assistant' && isCasual && (
                          <div className="flex items-center justify-between gap-2 text-[11px] text-[#9b9bb4]">
                            <span className="font-semibold text-[#ff2d95]">
                              {msg.agent || persona.assistant_name || 'Sage'}
                            </span>
                            {msg.metadata?.matched_training && (
                              <span className="rounded-full border border-[#39ff14]/40 bg-[#39ff14]/10 px-2 py-0.5 text-[10px] text-[#39ff14]">
                                Learned Reply
                              </span>
                            )}
                          </div>
                        )}

                        {msg.role === 'assistant' && !isCasual && (msg.agent || msg.intent) && (
                          <div className="flex flex-wrap items-center gap-2 border-b border-white/10 pb-2.5 text-[11px]">
                            {msg.agent && (
                              <span className="inline-flex items-center gap-1 rounded-md border border-[#ff00ff]/40 bg-[#ff00ff]/10 px-2 py-0.5 font-semibold text-[#ff00ff]">
                                <Cpu className="h-3 w-3" /> {msg.agent}
                              </span>
                            )}
                            {msg.intent && (
                              <span className="rounded-md border border-white/15 bg-white/5 px-2 py-0.5 font-mono text-[#ffff00]">
                                {msg.intent}
                              </span>
                            )}
                            {msg.execution_status && (
                              <span className="inline-flex items-center gap-1 rounded-md border border-[#39ff14]/40 bg-[#39ff14]/10 px-2 py-0.5 font-mono text-[#39ff14]">
                                <CheckCircle2 className="h-3 w-3" /> {msg.execution_status}
                              </span>
                            )}
                          </div>
                        )}

                        {/* Message Body */}
                        <FormattedText text={msg.content} />

                        {/* Circuit Diagram */}
                        {msg.circuit_data && <CircuitVisualizer circuitData={msg.circuit_data} />}

                        {/* Visualizations */}
                        {msg.visualizations && msg.visualizations.length > 0 && (
                          <div className="grid gap-4 md:grid-cols-2">
                            {msg.visualizations.map((viz, vIdx) => (
                              <div key={viz.id || vIdx} className="rounded-xl border border-white/10 bg-[#0b0b12] p-3">
                                <PlotlyChart spec={viz} height={270} />
                              </div>
                            ))}
                          </div>
                        )}

                        {/* Code Output */}
                        {msg.code && <CodeBlock code={msg.code} title="Generated Quantum Code" />}

                        {/* Inline Teach Better Reply button */}
                        {msg.role === 'assistant' && idx > 0 && (
                          <div className="pt-1">
                            {inlineTeachIdx === idx ? (
                              <div className="mt-2 space-y-2 rounded-xl border border-[#39ff14]/35 bg-[#0b0f0d] p-2.5">
                                <p className="text-[11px] font-semibold text-[#39ff14]">
                                  Teach {persona.assistant_name} a better reply for this message:
                                </p>
                                <textarea
                                  rows={2}
                                  value={inlineTeachText}
                                  onChange={(e) => setInlineTeachText(e.target.value)}
                                  placeholder="Type how you want me to reply next time..."
                                  className="w-full rounded-lg border border-white/15 bg-[#12121b] p-2 text-xs text-white"
                                />
                                <div className="flex gap-2">
                                  <button
                                    onClick={() => handleSaveInlineTeach(idx)}
                                    className="rounded-lg bg-[#39ff14] px-3 py-1 text-[11px] font-bold text-[#0a0a0f]"
                                  >
                                    Save & Learn
                                  </button>
                                  <button
                                    onClick={() => setInlineTeachIdx(null)}
                                    className="rounded-lg border border-white/15 px-3 py-1 text-[11px] text-[#b5b5c9]"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <button
                                onClick={() => {
                                  setInlineTeachIdx(idx)
                                  setInlineTeachText('')
                                }}
                                className="inline-flex items-center gap-1 text-[11px] text-[#8f8fa6] transition hover:text-[#39ff14]"
                              >
                                <GraduationCap className="h-3 w-3" /> Teach better reply
                              </button>
                            )}
                          </div>
                        )}
                      </div>

                      {msg.role === 'user' && (
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#39ff14]/50 bg-[#39ff14]/15 text-[#39ff14]">
                          <User className="h-4 w-4" />
                        </div>
                      )}
                    </motion.div>
                  )
                })}

                {loading && (
                  <div className="flex items-center gap-3 text-xs text-[#39ff14]">
                    <Activity className="h-4 w-4 animate-pulse text-[#ff2d95]" />
                    <span>{persona.assistant_name} is thinking...</span>
                  </div>
                )}

                {error && (
                  <div className="rounded-xl border border-[#ff2d95]/50 bg-[#ff2d95]/10 px-4 py-3 text-xs text-[#ff2d95]">
                    {error}
                  </div>
                )}
                <div ref={bottomRef} />
              </div>

              {/* Input Bar */}
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  sendPrompt()
                }}
                className="border-t border-white/10 p-4"
              >
                <div className="flex gap-3">
                  <input
                    type="text"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder={`Message ${persona.assistant_name}... (chat normally, ask math, or run quantum tasks)`}
                    className="flex-1 rounded-xl border border-[#ff2d95]/30 bg-[#0c0c13] px-4 py-3 text-sm text-white placeholder-[#7d7d96] focus:border-[#39ff14] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={loading || !input.trim()}
                    className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#ff2d95] to-[#ff6b00] px-5 py-3 text-sm font-bold text-white shadow-neon-pink transition hover:brightness-110 disabled:opacity-40"
                  >
                    <Send className="h-4 w-4" />
                    Send
                  </button>
                </div>
              </form>
            </>
          )}
        </section>
      </div>
    </div>
  )
}
