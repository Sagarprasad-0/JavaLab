import { useState } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { Sparkles, Play, Users, GitCommit, Wand2, LogIn, UserPlus, Zap } from 'lucide-react'
import { useAuth } from '../lib/auth.jsx'
import { useToast } from '../lib/toast.jsx'
import { useTheme } from '../lib/theme.jsx'
import { Avatar, Spinner } from '../components/ui.jsx'
import { Moon, Sun } from 'lucide-react'

const COLORS = ['#FF6B4A', '#F59E0B', '#22C58B', '#3B82F6', '#8B5CF6', '#EC4899']
const EMOJIS = ['🦊', '🐬', '🐙', '🦄', '🐼', '🐸', '🦉', '🐯', '🚀', '🌻', '🍉', '☕']

export default function Login() {
  const { user, login, signup, demo } = useAuth()
  const toast = useToast()
  const { dark, toggle } = useTheme()
  const nav = useNavigate()
  const [params] = useSearchParams()
  const next = params.get('next') || '/'
  const [mode, setMode] = useState('login')
  const [busy, setBusy] = useState(false)
  const [f, setF] = useState({ identifier: '', username: '', email: '', password: '', avatarColor: COLORS[0], avatarEmoji: EMOJIS[0] })
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }))

  if (user) return <Navigate to={next} replace />

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    try {
      if (mode === 'login') await login(f.identifier, f.password)
      else await signup({ username: f.username, email: f.email, password: f.password, avatarColor: f.avatarColor, avatarEmoji: f.avatarEmoji })
      toast.success(mode === 'login' ? 'Welcome back!' : 'Account created — welcome to JavaLab!')
      nav(next, { replace: true })
    } catch (err) { toast.error(err.message) } finally { setBusy(false) }
  }
  const quick = async (who) => {
    setBusy(true)
    try { await demo(who); toast.success(`Signed in as the ${who} demo user`); nav(next, { replace: true }) }
    catch (err) { toast.error(err.message) } finally { setBusy(false) }
  }

  const features = [
    { icon: <Play size={18} />, color: 'bg-coral', title: 'Stateful Java cells', text: 'Real JShell kernel — variables & classes carry over between cells.' },
    { icon: <Users size={18} />, color: 'bg-sky', title: 'Live collaboration', text: 'Colored cursors, shared outputs, QR & code sharing.' },
    { icon: <GitCommit size={18} />, color: 'bg-sun', title: 'Git-style history', text: 'Commit, diff and roll back — live for everyone.' },
    { icon: <Wand2 size={18} />, color: 'bg-mint', title: 'AI that fixes errors', text: 'One click “Fix with AI” on any compile or runtime error.' },
  ]

  return (
    <div className="min-h-full grid lg:grid-cols-2 bg-canvas">
      <div className="hidden lg:flex flex-col justify-between p-12 relative overflow-hidden bg-gradient-to-br from-coral/15 via-sun/10 to-sky/10">
        <div className="absolute -top-20 -right-20 h-72 w-72 rounded-full bg-sun/25 blur-3xl" />
        <div className="absolute bottom-0 -left-16 h-72 w-72 rounded-full bg-mint/20 blur-3xl" />
        <div className="flex items-center gap-2.5 relative">
          <span className="h-10 w-10 rounded-2xl bg-coral flex items-center justify-center text-white shadow-card"><Sparkles size={20} /></span>
          <span className="font-extrabold text-2xl tracking-tight">JavaLab <span className="text-coral">Studio</span></span>
        </div>
        <div className="relative">
          <h1 className="text-5xl font-extrabold leading-[1.1] tracking-tight">Java notebooks,<br />sunny &amp; shared. ☀️</h1>
          <p className="mt-4 text-lg text-muted max-w-md">A calm, Colab-style home for <code className="font-mono text-coral">.ijnb</code> notebooks and <code className="font-mono text-sky">.java</code> files — built for pairing.</p>
          <div className="mt-8 grid grid-cols-2 gap-3 max-w-xl">
            {features.map((x, i) => (
              <div key={x.title} className="card p-4 floaty" style={{ animationDelay: `${i * 0.5}s` }}>
                <span className={`h-8 w-8 rounded-xl ${x.color} text-white flex items-center justify-center mb-2`}>{x.icon}</span>
                <p className="font-bold text-sm">{x.title}</p>
                <p className="text-xs text-muted mt-0.5 leading-relaxed">{x.text}</p>
              </div>
            ))}
          </div>
        </div>
        <p className="text-xs text-muted relative">Open source · Spring Boot + JShell · Yjs real-time sync</p>
      </div>

      <div className="flex items-center justify-center p-5 sm:p-10 relative">
        <button className="btn-icon absolute top-4 right-4" onClick={toggle} aria-label="Toggle dark mode">{dark ? <Sun size={19} /> : <Moon size={19} />}</button>
        <div className="w-full max-w-md">
          <div className="lg:hidden flex items-center gap-2 mb-6">
            <span className="h-9 w-9 rounded-xl bg-coral flex items-center justify-center text-white"><Sparkles size={18} /></span>
            <span className="font-extrabold text-xl">JavaLab <span className="text-coral">Studio</span></span>
          </div>
          <h2 className="text-3xl font-extrabold tracking-tight">{mode === 'login' ? 'Welcome back 👋' : 'Create your account'}</h2>
          <p className="text-muted mt-1 mb-6">{mode === 'login' ? 'Sign in to pick up where you left off.' : 'Pick an avatar, then start coding together.'}</p>

          <div className="grid grid-cols-2 gap-2 mb-5">
            <button type="button" className="btn-primary !py-2.5" disabled={busy} onClick={() => quick('demo')}><Zap size={16} /> Demo Login</button>
            <button type="button" className="btn-ghost !py-2.5" disabled={busy} onClick={() => quick('alex')}>🐬 Demo as Alex</button>
          </div>
          <div className="flex items-center gap-3 text-xs font-bold text-muted mb-5"><span className="h-px flex-1 bg-line" />OR<span className="h-px flex-1 bg-line" /></div>

          <form onSubmit={submit} className="space-y-3.5">
            {mode === 'login' ? (
              <Field label="Username or email"><input className="input" autoFocus required value={f.identifier} onChange={set('identifier')} autoComplete="username" /></Field>
            ) : (
              <>
                <Field label="Username"><input className="input" required minLength={3} maxLength={24} value={f.username} onChange={set('username')} autoComplete="username" /></Field>
                <Field label="Email"><input type="email" className="input" required value={f.email} onChange={set('email')} autoComplete="email" /></Field>
              </>
            )}
            <Field label="Password"><input type="password" className="input" required minLength={mode === 'login' ? 1 : 6} value={f.password} onChange={set('password')} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} /></Field>

            {mode === 'signup' && (
              <div className="card p-3.5 space-y-3">
                <div className="flex items-center gap-3">
                  <Avatar user={{ avatarColor: f.avatarColor, avatarEmoji: f.avatarEmoji }} size={46} />
                  <p className="text-sm text-muted font-semibold">Your avatar — it shows next to your live cursor.</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {COLORS.map((c) => (
                    <button type="button" key={c} aria-label={`Color ${c}`} onClick={() => setF((s) => ({ ...s, avatarColor: c }))} className={`h-7 w-7 rounded-full transition ${f.avatarColor === c ? 'ring-2 ring-offset-2 ring-offset-card scale-110' : ''}`} style={{ background: c, '--tw-ring-color': c }} />
                  ))}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {EMOJIS.map((m) => (
                    <button type="button" key={m} onClick={() => setF((s) => ({ ...s, avatarEmoji: m }))} className={`h-9 w-9 rounded-xl text-lg transition ${f.avatarEmoji === m ? 'bg-sky/15 ring-2 ring-sky' : 'bg-soft hover:bg-line'}`}>{m}</button>
                  ))}
                </div>
              </div>
            )}
            <button className="btn-primary w-full !py-3 text-base" disabled={busy}>
              {busy ? <Spinner /> : mode === 'login' ? <LogIn size={17} /> : <UserPlus size={17} />}
              {mode === 'login' ? 'Sign in' : 'Create account'}
            </button>
          </form>
          <p className="text-sm text-center text-muted mt-5">
            {mode === 'login' ? "New here?" : 'Already have an account?'}{' '}
            <button className="font-bold text-sky hover:underline" onClick={() => setMode(mode === 'login' ? 'signup' : 'login')}>
              {mode === 'login' ? 'Create an account' : 'Sign in'}
            </button>
          </p>
        </div>
      </div>
    </div>
  )
}

function Field({ label, children }) {
  return (
    <label className="block">
      <span className="block text-xs font-bold text-muted mb-1.5">{label}</span>
      {children}
    </label>
  )
}
