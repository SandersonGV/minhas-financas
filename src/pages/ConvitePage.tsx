import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useAcceptInvite } from '../hooks/useGroup'
import { useAuthStore } from '../stores/authStore'

export default function ConvitePage() {
  const { token } = useParams()
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const loading = useAuthStore((s) => s.loading)
  const signUp = useAuthStore((s) => s.signUp)
  const accept = useAcceptInvite()

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (loading || !token) return
    if (!user) return
    if (accept.isIdle) {
      accept.mutate(token, {
        onSuccess: () => navigate('/', { replace: true }),
      })
    }
  }, [token, user, loading, accept.isIdle])

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    const err = await signUp(name, email, password)
    if (err) {
      setError(err)
      setBusy(false)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-muted">Carregando...</div>
    )
  }

  if (user && accept.isPending) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="card text-center py-12 max-w-md space-y-4">
          <div className="text-4xl">🔄</div>
          <h2 className="text-xl font-serif">Aceitando convite...</h2>
        </div>
      </div>
    )
  }

  if (accept.isError) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="card text-center py-12 max-w-md space-y-4">
          <div className="text-4xl">❌</div>
          <h2 className="text-xl font-serif">Convite inválido</h2>
          <p className="text-sm text-muted">{accept.error.message}</p>
          <button onClick={() => navigate('/login')} className="btn-primary">Fazer login</button>
        </div>
      </div>
    )
  }

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="card py-10 px-8 max-w-sm w-full space-y-6">
          <div className="text-center">
            <h2 className="text-xl font-serif">Você foi convidado!</h2>
            <p className="text-sm text-muted mt-1">Crie sua conta para aceitar o convite</p>
          </div>
          <form onSubmit={handleRegister} className="space-y-4">
            <div>
              <label className="label">Nome</label>
              <input type="text" className="input" required value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div>
              <label className="label">Email</label>
              <input type="email" className="input" required value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div>
              <label className="label">Senha</label>
              <input type="password" className="input" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} />
            </div>
            {error && <p className="text-danger text-sm">{error}</p>}
            <button type="submit" className="btn-primary w-full" disabled={busy}>
              {busy ? 'Criando conta...' : 'Criar conta e aceitar convite'}
            </button>
          </form>
          <p className="text-xs text-muted text-center">
            Já tem conta?{' '}
            <a href={`/login?redirect=/convite/${token}`} className="text-accent hover:underline">Fazer login</a>
          </p>
        </div>
      </div>
    )
  }

  return null
}
