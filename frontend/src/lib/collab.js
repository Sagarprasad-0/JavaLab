import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import * as Y from 'yjs'
import { WebsocketProvider } from 'y-websocket'
import { COLLAB_URL, WS_URL, api, getToken } from './api.js'
import { newId, parseNotebook, serializeNotebook, srcToString } from './notebook.js'

/* ------------------------------------------------------------------ Y.Doc <-> file content */

export function makeCellMap(c) {
  const m = new Y.Map()
  m.set('id', c.id || newId())
  m.set('cell_type', c.cell_type)
  const t = new Y.Text()
  t.insert(0, c.source || '')
  m.set('source', t)
  m.set('outputs', c.outputs || [])
  m.set('executionCount', c.execution_count ?? null)
  return m
}

export function cellFromMap(m) {
  return {
    id: m.get('id'),
    cell_type: m.get('cell_type'),
    source: m.get('source')?.toString() ?? '',
    outputs: m.get('outputs') || [],
    execution_count: m.get('executionCount') ?? null,
  }
}

export function serializeDoc(doc, kind) {
  if (kind === 'java') return doc.getText('code').toString()
  const cells = doc.getArray('cells').toArray().map(cellFromMap)
  return serializeNotebook(cells, doc.getMap('meta').get('nbmeta'))
}

function fill(doc, kind, content) {
  if (kind === 'java') {
    const t = doc.getText('code')
    t.delete(0, t.length)
    t.insert(0, content || '')
    return
  }
  const nb = parseNotebook(content)
  const arr = doc.getArray('cells')
  arr.delete(0, arr.length)
  arr.push(nb.cells.map(makeCellMap))
  const meta = doc.getMap('meta')
  meta.set('nbmeta', nb.metadata)
  meta.set('counter', nb.cells.reduce((mx, c) => Math.max(mx, c.execution_count || 0), 0))
}

/** First user to open an empty room seeds it from the saved file. */
export function hydrateDoc(doc, kind, content) {
  doc.transact(() => {
    fill(doc, kind, content)
    doc.getMap('meta').set('hydrated', true)
  }, 'hydrate')
}

/** Used by rollback: replaces everything, every connected collaborator receives it live. */
export function replaceDocContent(doc, kind, content) {
  doc.transact(() => fill(doc, kind, content), 'rollback')
}

/* ------------------------------------------------------------------ hooks */

export function useCollab(file, user, canEdit) {
  const [state, setState] = useState({ doc: null, provider: null, ready: false, status: 'connecting', solo: false })
  const [peers, setPeers] = useState([])
  const kind = file.entry.type

  useEffect(() => {
    const doc = new Y.Doc()
    const provider = new WebsocketProvider(COLLAB_URL, `file-${file.entry.id}`, doc, { connect: true })
    provider.awareness.setLocalStateField('user', {
      id: user.id,
      name: user.username + (canEdit ? '' : ' (viewing)'),
      color: user.avatarColor,
      colorLight: user.avatarColor + '33',
      emoji: user.avatarEmoji,
    })
    let hydrated = false
    let dead = false
    const finish = (solo) => {
      if (hydrated || dead) return
      hydrated = true
      if (!doc.getMap('meta').get('hydrated')) hydrateDoc(doc, kind, file.content)
      setState((s) => ({ ...s, ready: true, solo }))
    }
    provider.on('status', (e) => setState((s) => ({ ...s, status: e.status })))
    provider.on('sync', (synced) => { if (synced) finish(false) })
    // If the sync server is unreachable we fall back to solo mode (no live collaboration)
    const timer = setTimeout(() => {
      if (!hydrated) {
        provider.disconnect()
        finish(true)
        setState((s) => ({ ...s, status: 'offline' }))
      }
    }, 3500)
    const onAware = () => {
      const seen = new Map()
      provider.awareness.getStates().forEach((st, clientId) => {
        if (st.user) seen.set(st.user.id, { ...st.user, self: clientId === doc.clientID })
      })
      setPeers([...seen.values()])
    }
    provider.awareness.on('change', onAware)
    onAware()
    setState({ doc, provider, ready: false, status: 'connecting', solo: false })
    return () => {
      dead = true
      clearTimeout(timer)
      provider.awareness.off('change', onAware)
      provider.destroy()
      doc.destroy()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file.entry.id, user.id, canEdit])

  return { ...state, peers }
}

/** Re-renders whenever the shared cell array (or anything inside a cell) changes. */
export function useYCells(doc, enabled = true) {
  const [, bump] = useState(0)
  useEffect(() => {
    if (!doc || !enabled) return
    const arr = doc.getArray('cells')
    const h = () => bump((n) => n + 1)
    arr.observeDeep(h)
    bump((n) => n + 1)
    return () => arr.unobserveDeep(h)
  }, [doc, enabled])
  return doc && enabled ? doc.getArray('cells').toArray() : []
}

/** Debounced auto-save + manual save. Only local edits mark the doc dirty. */
export function useAutosave({ doc, provider, kind, fileId, canEdit, ready }) {
  const [status, setStatus] = useState('saved')
  const dirty = useRef(false)
  const timer = useRef(null)
  const saving = useRef(null)

  const saveNow = useCallback(async () => {
    if (!doc || !canEdit) return
    clearTimeout(timer.current)
    if (saving.current) await saving.current.catch(() => {})
    setStatus('saving')
    dirty.current = false
    const p = api.put(`/api/files/${fileId}/content`, { content: serializeDoc(doc, kind) })
    saving.current = p
    try {
      await p
      setStatus(dirty.current ? 'unsaved' : 'saved')
    } catch (e) {
      dirty.current = true
      setStatus('error')
      throw e
    } finally {
      saving.current = null
    }
  }, [doc, kind, fileId, canEdit])

  useEffect(() => {
    if (!doc || !ready || !canEdit) return
    const onUpdate = (_u, origin) => {
      if (origin === provider || origin === 'hydrate' || origin === 'rollback') return
      dirty.current = true
      setStatus('unsaved')
      clearTimeout(timer.current)
      timer.current = setTimeout(() => saveNow().catch(() => {}), 1500)
    }
    doc.on('update', onUpdate)
    const beforeUnload = () => {
      if (dirty.current) api.keepalivePut(`/api/files/${fileId}/content`, { content: serializeDoc(doc, kind) }).catch(() => {})
    }
    window.addEventListener('beforeunload', beforeUnload)
    return () => {
      doc.off('update', onUpdate)
      window.removeEventListener('beforeunload', beforeUnload)
      clearTimeout(timer.current)
      if (dirty.current) beforeUnload() // flush on file switch
    }
  }, [doc, provider, ready, canEdit, saveNow, fileId, kind])

  const markSaved = useCallback(() => { dirty.current = false; setStatus('saved') }, [])
  return { status: canEdit ? status : 'readonly', saveNow, markSaved }
}

/** Persistent JShell kernel connection (one per notebook; shared by everyone editing it). */
export function useKernel(fileId, enabled) {
  const [state, setState] = useState('connecting') // connecting | idle | busy | closed | denied
  const ws = useRef(null)
  const pending = useRef(new Map())
  const restartWaiters = useRef([])
  const busy = useRef(0)

  useEffect(() => {
    if (!enabled) { setState('denied'); return }
    let closed = false
    let retry
    const connect = () => {
      setState('connecting')
      const sock = new WebSocket(`${WS_URL}/ws/execute/file-${fileId}?token=${encodeURIComponent(getToken() || '')}`)
      ws.current = sock
      sock.onmessage = (ev) => {
        let m
        try { m = JSON.parse(ev.data) } catch { return }
        if (m.type === 'ready') setState(busy.current > 0 ? 'busy' : 'idle')
        else if (m.type === 'result') {
          const p = pending.current.get(m.cellId)
          if (p) { pending.current.delete(m.cellId); busy.current = Math.max(0, busy.current - 1); p.resolve(m.result) }
          setState(busy.current > 0 ? 'busy' : 'idle')
        } else if (m.type === 'restarted') {
          restartWaiters.current.splice(0).forEach((r) => r())
        } else if (m.type === 'fatal') {
          pending.current.forEach((p) => p.reject(new Error(m.message)))
          pending.current.clear()
        }
      }
      sock.onclose = (ev) => {
        pending.current.forEach((p) => p.reject(new Error('The Java runtime connection was lost')))
        pending.current.clear()
        busy.current = 0
        if (closed) return
        if (ev.code === 1008) { setState('denied'); return }
        setState('closed')
        retry = setTimeout(connect, 2000)
      }
    }
    connect()
    const ping = setInterval(() => { if (ws.current?.readyState === 1) ws.current.send('{"type":"ping"}') }, 30000)
    return () => { closed = true; clearTimeout(retry); clearInterval(ping); ws.current?.close() }
  }, [fileId, enabled])

  const run = useCallback((cellId, code) => new Promise((resolve, reject) => {
    const s = ws.current
    if (!s || s.readyState !== 1) return reject(new Error('Java runtime is not connected yet. Check that the backend is running.'))
    pending.current.set(cellId, { resolve, reject })
    busy.current += 1
    setState('busy')
    s.send(JSON.stringify({ type: 'run', cellId, code }))
  }), [])

  const interrupt = useCallback(() => { if (ws.current?.readyState === 1) ws.current.send('{"type":"interrupt"}') }, [])
  const restart = useCallback(() => new Promise((resolve, reject) => {
    const s = ws.current
    if (!s || s.readyState !== 1) return reject(new Error('Java runtime is not connected'))
    restartWaiters.current.push(resolve)
    s.send('{"type":"restart"}')
  }), [])

  return useMemo(() => ({ state, run, interrupt, restart }), [state, run, interrupt, restart])
}
