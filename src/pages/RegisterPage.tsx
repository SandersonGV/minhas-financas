import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuthStore } from '../stores/authStore'

export default function RegisterPage() {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)
  const signUp = useAuthStore((s) => s.signUp)
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const redirect = params.get('redirect')

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    const err = await signUp(name, email, password)
    setLoading(false)
    if (err) {
      setError(err)
    } else {
      const { data: { session } } = await import('../lib/supabase').then(m => m.supabase.auth.getSession())
      if (session) {
        navigate(redirect || '/')
      } else {
        setSuccess(true)
      }
    }
  }

  if (success) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="card w-full max-w-sm text-center space-y-4">
          <div className="text-4xl">📧</div>
          <h2 className="text-xl font-serif">Confirme seu email</h2>
          <p className="text-sm text-muted">
            Enviamos um link de confirmação para <strong>{email}</strong>. Clique nele para ativar sua conta.
          </p>
          <Link to={`/login${redirect ? `?redirect=${redirect}` : ''}`} className="btn-primary inline-block">Ir para o login</Link>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <form onSubmit={onSubmit} className="card w-full max-w-sm space-y-5">
        <h2 className="text-2xl font-serif text-center">Criar conta</h2>

        <div>
          <label className="block text-sm mb-1">Nome</label>
          <input type="text" value={name} onChange={(e) => setName(e.target.value)} className="input" required />
        </div>
        <div>
          <label className="block text-sm mb-1">Email</label>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="input" required />
        </div>
        <div>
          <label className="block text-sm mb-1">Senha</label>
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="input" minLength={6} required />
        </div>

        {error && <div className="bg-danger/10 border border-danger/30 rounded-lg p-3 text-sm text-danger">{error}</div>}

        <button type="submit" className="btn-primary w-full" disabled={loading}>
          {loading ? 'Criando...' : 'Criar conta'}
        </button>

        <p className="text-sm text-center text-muted">
          Já tem conta? <Link to="/login" className="text-accent hover:underline">Entrar</Link>
        </p>
      </form>
    </div>
  )
}
