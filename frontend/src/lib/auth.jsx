import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { api, getToken, setToken } from './api.js'

const Ctx = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(!!getToken())

  useEffect(() => {
    if (!getToken()) return
    api.get('/api/auth/me').then((r) => setUser(r.user)).catch(() => setToken(null)).finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    const h = () => { setToken(null); setUser(null) }
    window.addEventListener('javalab:unauth', h)
    return () => window.removeEventListener('javalab:unauth', h)
  }, [])

  // presence heartbeat -> friends see you as Online
  useEffect(() => {
    if (!user) return
    const t = setInterval(() => api.post('/api/presence/ping').catch(() => {}), 20000)
    return () => clearInterval(t)
  }, [user])

  const accept = (r) => { setToken(r.token); setUser(r.user); return r.user }
  const login = useCallback(async (identifier, password) => accept(await api.post('/api/auth/login', { identifier, password })), [])
  const signup = useCallback(async (data) => accept(await api.post('/api/auth/signup', data)), [])
  const demo = useCallback(async (who) => accept(await api.post('/api/auth/demo', { user: who })), [])
  const logout = useCallback(() => { setToken(null); setUser(null) }, [])

  return <Ctx.Provider value={{ user, loading, login, signup, demo, logout }}>{children}</Ctx.Provider>
}

export const useAuth = () => useContext(Ctx)
