import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { useEffect } from 'react'
import { useAuthStore } from './stores/authStore'
import Layout from './components/Layout'
import LoginPage from './pages/LoginPage'

import DashboardPage from './pages/DashboardPage'
import NovaDespesaPage from './pages/NovaDespesaPage'
import MembrosPage from './pages/MembrosPage'
import PerfilPage from './pages/PerfilPage'
import ConvitePage from './pages/ConvitePage'
import InvestimentosPage from './pages/InvestimentosPage'

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const user = useAuthStore((s) => s.user)
  const loading = useAuthStore((s) => s.loading)

  if (loading) return <div className="min-h-screen flex items-center justify-center text-muted">Carregando...</div>
  if (!user) return <Navigate to="/login" replace />
  return <>{children}</>
}

export default function App() {
  const loadSession = useAuthStore((s) => s.loadSession)

  useEffect(() => { loadSession() }, [])

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/convite/:token" element={<ConvitePage />} />
        <Route
          element={
            <ProtectedRoute>
              <Layout />
            </ProtectedRoute>
          }
        >
          <Route path="/" element={<DashboardPage />} />
          <Route path="/nova-despesa" element={<NovaDespesaPage />} />
          <Route path="/membros" element={<MembrosPage />} />
          <Route path="/perfil" element={<PerfilPage />} />
          <Route path="/investimentos" element={<InvestimentosPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
