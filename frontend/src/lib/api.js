export const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:8080').replace(/\/$/, '')
export const WS_URL = (import.meta.env.VITE_WS_URL || API_URL.replace(/^http/, 'ws')).replace(/\/$/, '')
export const COLLAB_URL = import.meta.env.VITE_COLLAB_URL || 'ws://localhost:1234'

const KEY = 'javalab_token'
export const getToken = () => localStorage.getItem(KEY)
export const setToken = (t) => (t ? localStorage.setItem(KEY, t) : localStorage.removeItem(KEY))

async function request(method, path, body, extra = {}) {
  const headers = { ...(extra.headers || {}) }
  const token = getToken()
  if (token) headers.Authorization = `Bearer ${token}`
  let payload = body
  if (body !== undefined && !(body instanceof FormData)) {
    headers['Content-Type'] = 'application/json'
    payload = JSON.stringify(body)
  }
  let res
  try {
    res = await fetch(API_URL + path, { method, headers, body: payload, keepalive: extra.keepalive })
  } catch {
    throw new Error('Cannot reach the JavaLab backend. Is it running on ' + API_URL + '?')
  }
  if (extra.blob && res.ok) return res.blob()
  const text = await res.text()
  let data = null
  try { data = text ? JSON.parse(text) : null } catch { data = { error: text } }
  if (!res.ok) {
    if (res.status === 401 && token) window.dispatchEvent(new Event('javalab:unauth'))
    throw new Error((data && data.error) || `Request failed (${res.status})`)
  }
  return data
}

export const api = {
  get: (p) => request('GET', p),
  post: (p, b) => request('POST', p, b ?? {}),
  put: (p, b) => request('PUT', p, b ?? {}),
  del: (p) => request('DELETE', p),
  upload: (p, form) => request('POST', p, form),
  keepalivePut: (p, b) => request('PUT', p, b, { keepalive: true }),
  async download(path, filename) {
    const blob = await request('GET', path, undefined, { blob: true })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 2000)
  },
}
