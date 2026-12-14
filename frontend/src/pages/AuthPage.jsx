import React, { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { KeyRound, Sparkles, UserPlus } from 'lucide-react'
import { useAuth } from '../context/AuthContext'

export default function AuthPage() {
  const [mode, setMode] = useState('login')
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const { login, register } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const redirectTo = location.state?.from || '/dashboard'

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      if (mode === 'login') {
        await login(email, password)
      } else {
        await register(username, email, password)
      }
      navigate(redirectTo, { replace: true })
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="relative z-10 mx-auto flex min-h-[calc(100vh-5rem)] max-w-md items-center px-4 py-12">
      <div className="glass-card w-full rounded-3xl p-7">
        <div className="text-center">
          <div className="mx-auto mb-3 inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-[#ff2d95]/50 bg-[#ff2d95]/15 text-[#ff2d95]">
            <Sparkles className="h-6 w-6" />
          </div>
          <h1 className="font-display text-2xl font-bold text-white">
            {mode === 'login' ? 'Welcome Back' : 'Create Quantum Account'}
          </h1>
          <p className="mt-1 text-xs text-[#a1a1b5]">
            JWT-secured access to your Dashboard, Saved Circuits, and Chat History.
          </p>
        </div>

        <div className="mt-6 grid grid-cols-2 rounded-xl border border-white/10 bg-[#0d0d14] p-1 text-xs font-semibold">
          <button
            type="button"
            onClick={() => {
              setMode('login')
              setError('')
            }}
            className={`rounded-lg py-2 transition ${
              mode === 'login' ? 'bg-[#ff2d95] text-white' : 'text-[#b5b5c9]'
            }`}
          >
            Login
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register')
              setError('')
            }}
            className={`rounded-lg py-2 transition ${
              mode === 'register' ? 'bg-[#39ff14] text-[#0a0a0f]' : 'text-[#b5b5c9]'
            }`}
          >
            Register
          </button>
        </div>

        {error && (
          <div className="mt-4 rounded-xl border border-[#ff2d95]/50 bg-[#ff2d95]/10 px-3.5 py-2.5 text-xs text-[#ff2d95]">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {mode === 'register' && (
            <div>
              <label className="text-xs text-[#c4c4d8]">Username</label>
              <input
                type="text"
                required
                minLength={3}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="quantum_researcher"
                className="mt-1 w-full rounded-xl border border-white/15 bg-[#0c0c13] px-3.5 py-2.5 text-sm text-white focus:border-[#39ff14] focus:outline-none"
              />
            </div>
          )}

          <div>
            <label className="text-xs text-[#c4c4d8]">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="researcher@quantumsage.ai"
              className="mt-1 w-full rounded-xl border border-white/15 bg-[#0c0c13] px-3.5 py-2.5 text-sm text-white focus:border-[#ff2d95] focus:outline-none"
            />
          </div>

          <div>
            <label className="text-xs text-[#c4c4d8]">Password</label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="mt-1 w-full rounded-xl border border-white/15 bg-[#0c0c13] px-3.5 py-2.5 text-sm text-white focus:border-[#ff2d95] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#ff2d95] to-[#ff6b00] py-3 text-sm font-bold text-white shadow-neon-pink transition hover:brightness-110 disabled:opacity-50"
          >
            {mode === 'login' ? <KeyRound className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />}
            {loading ? 'Authenticating...' : mode === 'login' ? 'Sign In' : 'Create Account'}
          </button>
        </form>
      </div>
    </div>
  )
}
