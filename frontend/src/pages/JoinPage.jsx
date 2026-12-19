import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { KeyRound, AlertTriangle } from 'lucide-react'
import { api } from '../lib/api.js'
import { useToast } from '../lib/toast.jsx'
import { Spinner } from '../components/ui.jsx'

export default function JoinPage() {
  const { code } = useParams()
  const nav = useNavigate()
  const toast = useToast()
  const [error, setError] = useState(null)
  const started = useRef(false)

  useEffect(() => {
    if (started.current) return
    started.current = true
    api.post(`/api/join/${code}`)
      .then((r) => { toast.success(`Joined "${r.name}" as ${r.role.toLowerCase()}`); nav(`/f/${r.fileId}`, { replace: true }) })
      .catch((e) => setError(e.message))
  }, [code, nav, toast])

  return (
    <div className="min-h-full flex items-center justify-center p-6">
      <div className="card p-8 max-w-sm w-full text-center space-y-3">
        {error ? (
          <>
            <div className="mx-auto h-14 w-14 rounded-2xl bg-coral/15 text-coral flex items-center justify-center"><AlertTriangle size={26} /></div>
            <h1 className="text-xl font-extrabold">Couldn't join</h1>
            <p className="text-sm text-muted">{error}</p>
            <Link to="/" className="btn-primary mt-2">Back to workspace</Link>
          </>
        ) : (
          <>
            <div className="mx-auto h-14 w-14 rounded-2xl bg-sky/15 text-sky flex items-center justify-center"><KeyRound size={26} /></div>
            <h1 className="text-xl font-extrabold">Joining with code {code.toUpperCase()}…</h1>
            <Spinner size={22} className="mx-auto text-sky" />
          </>
        )}
      </div>
    </div>
  )
}
