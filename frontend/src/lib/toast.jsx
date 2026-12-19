import { createContext, useCallback, useContext, useMemo, useState } from 'react'
import { CheckCircle2, AlertTriangle, Info, X } from 'lucide-react'

const Ctx = createContext(null)
let seq = 0

export function ToastProvider({ children }) {
  const [items, setItems] = useState([])
  const remove = useCallback((id) => setItems((l) => l.filter((t) => t.id !== id)), [])
  const push = useCallback((kind, text) => {
    const id = ++seq
    setItems((l) => [...l.slice(-3), { id, kind, text }])
    setTimeout(() => remove(id), kind === 'error' ? 6000 : 3200)
  }, [remove])
  const api = useMemo(() => ({
    success: (t) => push('success', t),
    error: (t) => push('error', t),
    info: (t) => push('info', t),
  }), [push])

  const icon = { success: <CheckCircle2 size={18} className="text-mint" />, error: <AlertTriangle size={18} className="text-coral" />, info: <Info size={18} className="text-sky" /> }
  return (
    <Ctx.Provider value={api}>
      {children}
      <div className="fixed bottom-4 right-4 left-4 sm:left-auto z-[100] flex flex-col gap-2 items-end pointer-events-none safe-bottom">
        {items.map((t) => (
          <div key={t.id} className="pointer-events-auto card animate-pop flex items-start gap-2.5 px-3.5 py-2.5 max-w-md w-full sm:w-auto shadow-pop">
            <span className="mt-0.5">{icon[t.kind]}</span>
            <p className="text-sm font-medium flex-1 break-words">{t.text}</p>
            <button className="btn-icon -mr-1 -mt-1" onClick={() => remove(t.id)}><X size={14} /></button>
          </div>
        ))}
      </div>
    </Ctx.Provider>
  )
}

export const useToast = () => useContext(Ctx)
