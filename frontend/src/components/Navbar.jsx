import React, { useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import {
  Atom,
  Bot,
  BrainCircuit,
  Cpu,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  Network,
  Sparkles,
  User,
  X,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'

const NAV_ITEMS = [
  { to: '/assistant', label: 'AI Assistant', icon: Bot },
  { to: '/workspace', label: 'Circuit Lab', icon: Cpu },
  { to: '/qml', label: 'Quantum ML', icon: BrainCircuit },
  { to: '/optimization', label: 'QAOA Studio', icon: Network },
  { to: '/vqe', label: 'Molecular VQE', icon: Atom },
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
]

export default function Navbar() {
  const { isAuthenticated, user, logout } = useAuth()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)

  const handleLogout = () => {
    logout()
    setOpen(false)
    navigate('/')
  }

  return (
    <header className="sticky top-0 z-50 border-b border-[#ff2d95]/20 bg-[#0a0a0f]/85 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
        <Link to="/" className="flex items-center gap-2.5 group">
          <div className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-[#ff2d95]/60 bg-[#14141f] shadow-neon-pink transition-transform group-hover:scale-105">
            <Sparkles className="h-5 w-5 text-[#ff2d95]" />
            <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-[#39ff14] shadow-[0_0_8px_#39ff14]" />
          </div>
          <div>
            <span className="font-display text-lg font-extrabold tracking-wider neon-gradient-text">
              QuantumSage
            </span>
            <p className="hidden text-[10px] uppercase tracking-[0.2em] text-[#a1a1b5] sm:block">
              AI Quantum Companion
            </p>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden items-center gap-1 lg:flex">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition-all ${
                  isActive
                    ? 'border border-[#ff2d95]/60 bg-[#ff2d95]/15 text-white shadow-neon-pink'
                    : 'text-[#b5b5c9] hover:bg-white/5 hover:text-[#39ff14]'
                }`
              }
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        {/* Auth Controls */}
        <div className="hidden items-center gap-3 lg:flex">
          {isAuthenticated ? (
            <>
              <div className="flex items-center gap-2 rounded-lg border border-[#39ff14]/35 bg-[#39ff14]/10 px-3 py-1.5 text-xs text-[#39ff14]">
                <User className="h-3.5 w-3.5" />
                <span className="font-medium">{user?.username}</span>
              </div>
              <button
                onClick={handleLogout}
                className="flex items-center gap-1.5 rounded-lg border border-[#ff6b00]/40 px-3 py-1.5 text-xs font-medium text-[#ff6b00] transition hover:bg-[#ff6b00]/15"
              >
                <LogOut className="h-3.5 w-3.5" />
                Logout
              </button>
            </>
          ) : (
            <Link
              to="/auth"
              className="flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#ff2d95] to-[#ff6b00] px-4 py-2 text-xs font-semibold text-white shadow-neon-pink transition hover:brightness-110"
            >
              <LogIn className="h-3.5 w-3.5" />
              Sign In
            </Link>
          )}
        </div>

        {/* Mobile Toggle */}
        <button
          onClick={() => setOpen((v) => !v)}
          className="rounded-lg border border-[#ff2d95]/30 p-2 text-[#f4f4f8] lg:hidden"
          aria-label="Toggle Menu"
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {open && (
        <div className="border-t border-[#ff2d95]/20 bg-[#0f0f18] px-4 py-4 lg:hidden">
          <div className="flex flex-col gap-2">
            {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                onClick={() => setOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm ${
                    isActive
                      ? 'border border-[#ff2d95]/50 bg-[#ff2d95]/15 text-white'
                      : 'text-[#b5b5c9] hover:bg-white/5'
                  }`
                }
              >
                <Icon className="h-4 w-4 text-[#ff2d95]" />
                <span>{label}</span>
              </NavLink>
            ))}
            <div className="mt-2 border-t border-white/10 pt-3">
              {isAuthenticated ? (
                <button
                  onClick={handleLogout}
                  className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#ff6b00]/40 py-2 text-sm text-[#ff6b00]"
                >
                  <LogOut className="h-4 w-4" />
                  Logout ({user?.username})
                </button>
              ) : (
                <Link
                  to="/auth"
                  onClick={() => setOpen(false)}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-[#ff2d95] to-[#ff6b00] py-2.5 text-sm font-semibold text-white"
                >
                  <LogIn className="h-4 w-4" />
                  Sign In / Register
                </Link>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  )
}
