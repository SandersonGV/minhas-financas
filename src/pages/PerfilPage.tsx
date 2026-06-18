import { useState, useEffect } from 'react'
import { useAuthStore } from '../stores/authStore'
import { useProfile, useUpdateProfile } from '../hooks/useUser'
import { supabase } from '../lib/supabase'
import { toast } from '../lib/toast'

export default function PerfilPage() {
  const user = useAuthStore((s) => s.user)
  const { data: profile } = useProfile()
  const updateProfile = useUpdateProfile()
  const [name, setName] = useState('')
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [savingPass, setSavingPass] = useState(false)

  useEffect(() => {
    if (profile) setName(profile.name)
  }, [profile])

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    updateProfile.mutate(name, {
      onSuccess: () => toast('Nome atualizado!', 'success'),
      onError: (err) => toast(err instanceof Error ? err.message : 'Erro ao atualizar nome', 'error'),
    })
  }

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!currentPassword) {
      toast('Digite a senha atual', 'error')
      return
    }
    if (newPassword.length < 6) {
      toast('Nova senha deve ter no mínimo 6 caracteres', 'error')
      return
    }
    setSavingPass(true)

    const { error: signInErr } = await supabase.auth.signInWithPassword({
      email: user!.email!,
      password: currentPassword,
    })
    if (signInErr) {
      toast('Senha atual incorreta', 'error')
      setSavingPass(false)
      return
    }

    const { error } = await supabase.auth.updateUser({ password: newPassword })
    setSavingPass(false)
    if (error) {
      toast(error.message, 'error')
    } else {
      toast('Senha alterada!', 'success')
      setCurrentPassword('')
      setNewPassword('')
    }
  }

  return (
    <>
      <h2 className="text-2xl font-serif mb-6">Configurações</h2>

      <form onSubmit={onSubmit} className="card max-w-md space-y-4">
        <div>
          <label className="block text-sm mb-1">Email</label>
          <input value={user?.email ?? ''} className="input" disabled />
        </div>
        <div>
          <label className="block text-sm mb-1">Nome</label>
          <input value={name} onChange={(e) => setName(e.target.value)} className="input" required />
        </div>
        <button type="submit" className="btn-primary" disabled={updateProfile.isPending}>
          {updateProfile.isPending ? 'Salvando...' : 'Salvar'}
        </button>
      </form>

      <form onSubmit={handleChangePassword} className="card max-w-md space-y-4">
        <h3 className="text-lg font-serif">Alterar senha</h3>
        <div>
          <label className="block text-sm mb-1">Senha atual</label>
          <input type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} className="input" required />
        </div>
        <div>
          <label className="block text-sm mb-1">Nova senha</label>
          <input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="input" minLength={6} required />
        </div>
        <button type="submit" className="btn-primary" disabled={savingPass || !newPassword || !currentPassword}>
          {savingPass ? 'Alterando...' : 'Alterar senha'}
        </button>
      </form>
    </>
  )
}
