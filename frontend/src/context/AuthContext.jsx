import React, { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { api } from '../services/api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('qs_user')
      return saved ? JSON.parse(saved) : null
    } catch {
      return null
    }
  })
  const [token, setToken] = useState(() => localStorage.getItem('qs_token') || null)
  const [loading, setLoading] = useState(false)

  const persistSession = useCallback((authPayload) => {
    localStorage.setItem('qs_token', authPayload.access_token)
    localStorage.setItem('qs_user', JSON.stringify(authPayload.user))
    setToken(authPayload.access_token)
    setUser(authPayload.user)
  }, [])

  const logout = useCallback(() => {
    localStorage.removeItem('qs_token')
    localStorage.removeItem('qs_user')
    setToken(null)
    setUser(null)
  }, [])

  useEffect(() => {
    if (!token) return
    let active = true
    setLoading(true)
    api
      .getMe()
      .then((profile) => {
        if (active) {
          setUser(profile)
          localStorage.setItem('qs_user', JSON.stringify(profile))
        }
      })
      .catch(() => {
        if (active) logout()
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [token, logout])

  const login = async (email, password) => {
    const res = await api.login({ email, password })
    persistSession(res)
    return res
  }

  const register = async (username, email, password) => {
    const res = await api.register({ username, email, password })
    persistSession(res)
    return res
  }

  return (
    <AuthContext.Provider value={{ user, token, loading, isAuthenticated: Boolean(token && user), login, register, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
