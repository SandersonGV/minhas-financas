import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMyGroup, useCreateGroup, useRemoveMember, useCreateInvite, useLeaveGroup, useUpdateGroupName } from '../hooks/useGroup'
import { useAuthStore } from '../stores/authStore'
import { toast } from '../lib/toast'
import { MembersSkeleton } from '../components/Skeleton'

export default function MembrosPage() {
  const { data: group, isLoading } = useMyGroup()
  const createGroup = useCreateGroup()
  const removeMember = useRemoveMember()
  const createInvite = useCreateInvite(group?.id ?? '')
  const leaveGroup = useLeaveGroup()
  const updateName = useUpdateGroupName()
  const user = useAuthStore((s) => s.user)
  const navigate = useNavigate()

  const [groupName, setGroupName] = useState('')
  const [editingName, setEditingName] = useState(false)
  const [editName, setEditName] = useState('')
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteLink, setInviteLink] = useState('')

  if (isLoading) {
    return <MembersSkeleton />
  }

  if (!group) {
    return (
      <div className="space-y-4 max-w-md mx-auto pt-12">
        <h2 className="text-2xl font-serif text-center">Criar grupo</h2>
        <p className="text-sm text-muted text-center">Crie um grupo para gerenciar despesas com outras pessoas.</p>
        <form onSubmit={(e) => { e.preventDefault(); if (groupName.trim()) createGroup.mutate(groupName.trim(), { onSuccess: () => setGroupName('') }) }} className="card space-y-4">
          <div>
            <label className="block text-sm mb-1">Nome do grupo</label>
            <input value={groupName} onChange={(e) => setGroupName(e.target.value)} className="input" placeholder="Ex: Apartamento" required />
          </div>
          <button type="submit" className="btn-primary w-full" disabled={createGroup.isPending}>
            {createGroup.isPending ? 'Criando...' : 'Criar grupo'}
          </button>
        </form>
      </div>
    )
  }

  const members = group.group_members ?? []
  const isOwner = members.find((m) => m.member_id === user?.id)?.role === 'owner'

  const handleGenerateInvite = async () => {
    const result = await createInvite.mutateAsync(inviteEmail || undefined)
    setInviteLink(`${window.location.origin}/convite/${result.token}`)
  }

  const handleRename = async () => {
    if (!editName.trim()) return
    await updateName.mutateAsync({ groupId: group.id, name: editName.trim() })
    setEditingName(false)
  }

  return (
    <>
      <h2 className="text-2xl font-serif mb-6">Membros</h2>

      <div className="card max-w-lg space-y-4">
        <div className="flex items-center justify-between">
          {editingName ? (
            <form onSubmit={(e) => { e.preventDefault(); handleRename() }} className="flex gap-2 flex-1">
              <input value={editName} onChange={(e) => setEditName(e.target.value)} className="input flex-1" autoFocus />
              <button type="submit" className="btn-primary text-sm">Salvar</button>
              <button type="button" onClick={() => setEditingName(false)} className="btn-secondary text-sm">Cancelar</button>
            </form>
          ) : (
            <>
              <div>
                <p className="text-sm text-muted">Grupo</p>
                <p className="font-medium">{group.name}</p>
              </div>
              {isOwner && (
                <button onClick={() => { setEditingName(true); setEditName(group.name) }} className="text-xs text-accent hover:underline">Renomear</button>
              )}
            </>
          )}
        </div>

        <div>
          <p className="text-sm text-muted mb-2">Membros ({members.length})</p>
          <div className="space-y-2">
            {members.map((m) => (
              <div key={m.id} className="flex items-center justify-between py-1">
                <div className="flex items-center gap-2">
                  <span className="font-medium text-sm">{m.profiles?.name ?? m.member_id.slice(0, 8)}</span>
                  {m.role === 'owner' && <span className="text-xs text-accent/70">(admin)</span>}
                </div>
                {isOwner && m.role !== 'owner' && (
                  <button onClick={() => removeMember.mutate(m.id)} className="text-xs text-danger/70 hover:text-danger">
                    Remover
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {isOwner && (
        <div className="card max-w-lg space-y-4">
          <div>
            <p className="text-sm mb-1">Convidar</p>
            <div className="flex gap-2">
              <input type="email" value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} className="input flex-1" placeholder="email@exemplo.com (opcional)" />
              <button onClick={handleGenerateInvite} className="btn-primary text-sm shrink-0" disabled={createInvite.isPending}>
                {createInvite.isPending ? '...' : 'Gerar'}
              </button>
            </div>
            <p className="text-xs text-muted mt-1">Se preencher o email, só essa pessoa poderá usar o convite.</p>
            {inviteLink && (
              <div className="mt-3 p-3 bg-bg-elevated rounded-xl space-y-2">
                <p className="text-xs text-muted">Link do convite:</p>
                <div className="flex gap-2">
                  <input readOnly value={inviteLink} className="input text-xs truncate flex-1" onClick={(e) => e.currentTarget.select()} />
                  <button
                    onClick={() => {
                      if (navigator.clipboard?.writeText) {
                        navigator.clipboard.writeText(inviteLink).then(() => toast('Link copiado!', 'success')).catch(() => {})
                      } else {
                        const el = document.createElement('textarea')
                        el.value = inviteLink
                        el.style.position = 'fixed'
                        el.style.opacity = '0'
                        document.body.appendChild(el)
                        el.select()
                        document.execCommand('copy')
                        document.body.removeChild(el)
                        toast('Link copiado!', 'success')
                      }
                    }}
                    className="btn-secondary text-xs shrink-0"
                  >
                    Copiar
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {!isOwner && (
        <div className="card max-w-lg">
          <button onClick={() => { if (confirm('Tem certeza que deseja sair do grupo?')) leaveGroup.mutate() }} className="text-sm text-danger/70 hover:text-danger">
            Sair do grupo
          </button>
        </div>
      )}
    </>
  )
}
