import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useAuth } from './lib/auth.jsx'
import Login from './pages/Login.jsx'
import Workspace from './pages/Workspace.jsx'
import JoinPage from './pages/JoinPage.jsx'
import { Spinner } from './components/ui.jsx'

function RequireAuth({ children }) {
  const { user, loading } = useAuth()
  const loc = useLocation()
  if (loading) return <div className="h-full flex items-center justify-center"><Spinner size={28} className="text-coral" /></div>
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(loc.pathname)}`} replace />
  return children
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/join/:code" element={<RequireAuth><JoinPage /></RequireAuth>} />
      <Route path="/*" element={<RequireAuth><Workspace /></RequireAuth>} />
    </Routes>
  )
}
