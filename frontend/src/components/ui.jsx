import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Loader2, X, AlertTriangle } from 'lucide-react'

export function Spinner({ size = 16, className = '' }) {
  return <Loader2 size={size} className={`animate-spin ${className}`} />
}

export function Avatar({ user, size = 32, ring = false, online }) {
  const color = user?.avatarColor || user?.color || '#FF6B4A'
  const emoji = user?.avatarEmoji || user?.emoji || (user?.username || user?.name || '?')[0]?.toUpperCase()
  return (
    <span className="relative inline-flex shrink-0" title={user?.username || user?.name}>
      <span
        className={`inline-flex items-center justify-center rounded-full select-none ${ring ? 'ring-2 ring-card' : ''}`}
        style={{ width: size, height: size, background: color + '2e', border: `2px solid ${color}`, fontSize: size * 0.5 }}
      >
        {emoji}
      </span>
      {online !== undefined && (
        <span className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-card ${online ? 'bg-mint' : 'bg-muted/40'}`} />
      )}
    </span>
  )
}

export function Badge({ tone = 'soft', children, className = '' }) {
  const tones = {
    soft: 'bg-soft text-muted',
    mint: 'bg-mint/15 text-mint-dark dark:text-mint',
    sky: 'bg-sky/15 text-sky-dark dark:text-sky',
    sun: 'bg-sun/20 text-sun-dark dark:text-sun',
    coral: 'bg-coral/15 text-coral-dark dark:text-coral',
  }
  return <span className={`chip ${tones[tone]} ${className}`}>{children}</span>
}

export const roleTone = { OWNER: 'coral', EDITOR: 'sky', VIEWER: 'soft' }
export const roleLabel = { OWNER: 'Owner', EDITOR: 'Editor', VIEWER: 'Viewer' }

export function Modal({ open, onClose, title, icon, children, width = 'max-w-lg', footer }) {
  useEffect(() => {
    if (!open) return
    const h = (e) => e.key === 'Escape' && onClose?.()
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [open, onClose])
  if (!open) return null
  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-[2px]" onClick={onClose} />
      <div className={`card relative w-full ${width} max-h-[92vh] flex flex-col animate-pop rounded-b-none sm:rounded-b-2xl shadow-pop`}>
        <div className="flex items-center gap-2.5 px-5 pt-4 pb-3 border-b border-line">
          {icon}
          <h2 className="font-extrabold text-lg flex-1 truncate">{title}</h2>
          <button className="btn-icon" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>
        <div className="px-5 py-4 overflow-y-auto flex-1">{children}</div>
        {footer && <div className="px-5 py-3 border-t border-line flex flex-wrap justify-end gap-2 safe-bottom">{footer}</div>}
      </div>
    </div>,
    document.body
  )
}

export function ConfirmModal({ open, onClose, onConfirm, title, message, confirmLabel = 'Confirm', danger, busy }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      icon={<AlertTriangle size={20} className={danger ? 'text-coral' : 'text-sun'} />}
      width="max-w-md"
      footer={
        <>
          <button className="btn-ghost" onClick={onClose}>Cancel</button>
          <button className={danger ? 'btn bg-red-500 text-white hover:bg-red-600' : 'btn-primary'} disabled={busy} onClick={onConfirm}>
            {busy && <Spinner />} {confirmLabel}
          </button>
        </>
      }
    >
      <p className="text-sm text-muted leading-relaxed">{message}</p>
    </Modal>
  )
}

export function PromptModal({ open, onClose, onSubmit, title, label, initial = '', submitLabel = 'Create', placeholder, icon }) {
  const [value, setValue] = useState(initial)
  const [busy, setBusy] = useState(false)
  useEffect(() => { if (open) { setValue(initial); setBusy(false) } }, [open, initial])
  const go = async (e) => {
    e?.preventDefault()
    if (!value.trim()) return
    setBusy(true)
    try { await onSubmit(value.trim()) } finally { setBusy(false) }
  }
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      icon={icon}
      width="max-w-md"
      footer={
        <>
          <button className="btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn-primary" disabled={busy || !value.trim()} onClick={go}>{busy && <Spinner />} {submitLabel}</button>
        </>
      }
    >
      <form onSubmit={go}>
        <label className="block text-xs font-bold text-muted mb-1.5">{label}</label>
        <input className="input" autoFocus value={value} onChange={(e) => setValue(e.target.value)} placeholder={placeholder} onFocus={(e) => e.target.select()} />
      </form>
    </Modal>
  )
}

export function Tabs({ tabs, value, onChange, className = '' }) {
  return (
    <div className={`flex gap-1 rounded-xl bg-soft p-1 ${className}`}>
      {tabs.map((t) => (
        <button
          key={t.id}
          onClick={() => onChange(t.id)}
          className={`flex-1 flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[13px] font-bold transition ${
            value === t.id ? 'bg-card text-ink shadow-sm' : 'text-muted hover:text-ink'
          }`}
        >
          {t.icon}
          {t.label}
          {t.count ? <span className="rounded-full bg-coral text-white text-[10px] px-1.5 leading-4">{t.count}</span> : null}
        </button>
      ))}
    </div>
  )
}

export function EmptyState({ icon, title, children, action }) {
  return (
    <div className="flex flex-col items-center text-center px-6 py-8 gap-2">
      <div className="h-14 w-14 rounded-2xl bg-sun/15 text-sun-dark dark:text-sun flex items-center justify-center mb-1 floaty">{icon}</div>
      <h3 className="font-extrabold">{title}</h3>
      <p className="text-sm text-muted max-w-xs leading-relaxed">{children}</p>
      {action}
    </div>
  )
}

/** Right slide-over drawer. */
export function Drawer({ open, onClose, title, icon, children, width = 'sm:w-[26rem]' }) {
  if (!open) return null
  return (
    <>
      <div className="absolute inset-0 z-30 bg-black/20 sm:bg-transparent" onClick={onClose} />
      <aside className={`absolute inset-y-0 right-0 z-40 w-full ${width} flex flex-col bg-card border-l border-line shadow-pop animate-slideIn`}>
        <div className="flex items-center gap-2 px-4 h-14 border-b border-line shrink-0">
          {icon}
          <h2 className="font-extrabold flex-1 truncate">{title}</h2>
          <button className="btn-icon" onClick={onClose} aria-label="Close drawer"><X size={18} /></button>
        </div>
        <div className="flex-1 min-h-0 flex flex-col">{children}</div>
      </aside>
    </>
  )
}

/** Floating menu rendered in a portal so it never gets clipped by scroll containers. */
export function Menu({ trigger, items, align = 'right' }) {
  const [open, setOpen] = useState(false)
  const [pos, setPos] = useState({ top: 0, left: 0 })
  const btn = useRef(null)
  const panel = useRef(null)

  useLayoutEffect(() => {
    if (!open || !btn.current) return
    const r = btn.current.getBoundingClientRect()
    const w = 200
    const left = align === 'right' ? Math.max(8, Math.min(r.right - w, window.innerWidth - w - 8)) : Math.min(r.left, window.innerWidth - w - 8)
    const top = r.bottom + 6 + items.length * 40 > window.innerHeight ? Math.max(8, r.top - 6 - items.length * 40) : r.bottom + 6
    setPos({ top, left })
  }, [open, align, items.length])

  useEffect(() => {
    if (!open) return
    const h = (e) => {
      if (panel.current?.contains(e.target) || btn.current?.contains(e.target)) return
      setOpen(false)
    }
    const esc = (e) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', h)
    document.addEventListener('touchstart', h)
    window.addEventListener('keydown', esc)
    window.addEventListener('resize', () => setOpen(false))
    return () => {
      document.removeEventListener('mousedown', h)
      document.removeEventListener('touchstart', h)
      window.removeEventListener('keydown', esc)
    }
  }, [open])

  return (
    <>
      <span ref={btn} className="inline-flex" onClick={(e) => { e.stopPropagation(); setOpen((o) => !o) }}>{trigger}</span>
      {open &&
        createPortal(
          <div ref={panel} style={{ top: pos.top, left: pos.left, width: 200 }} className="fixed z-[70] card p-1.5 animate-pop shadow-pop">
            {items.filter(Boolean).map((it, i) =>
              it.divider ? (
                <div key={i} className="my-1 h-px bg-line" />
              ) : (
                <button
                  key={i}
                  disabled={it.disabled}
                  onClick={(e) => { e.stopPropagation(); setOpen(false); it.onClick?.() }}
                  className={`w-full flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-semibold transition disabled:opacity-40 ${
                    it.danger ? 'text-red-500 hover:bg-red-500/10' : 'hover:bg-soft'
                  }`}
                >
                  {it.icon}
                  {it.label}
                </button>
              )
            )}
          </div>,
          document.body
        )}
    </>
  )
}

export function timeAgo(ts) {
  if (!ts) return ''
  const s = Math.max(1, Math.round((Date.now() - ts) / 1000))
  if (s < 60) return 'just now'
  const m = Math.round(s / 60)
  if (m < 60) return `${m}m ago`
  const h = Math.round(m / 60)
  if (h < 24) return `${h}h ago`
  const d = Math.round(h / 24)
  if (d < 30) return `${d}d ago`
  return new Date(ts).toLocaleDateString()
}

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text)
  } catch {
    const ta = document.createElement('textarea')
    ta.value = text
    document.body.appendChild(ta)
    ta.select()
    document.execCommand('copy')
    ta.remove()
  }
}
