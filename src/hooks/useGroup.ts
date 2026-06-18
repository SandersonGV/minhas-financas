import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import { useAuthStore } from '../stores/authStore'
import { toast } from '../lib/toast'
import type { Group, Member } from '../lib/types'

async function fetchMyGroup(userId: string) {
  const { data: membership } = await supabase
    .from('group_members')
    .select('group_id')
    .eq('member_id', userId)
    .maybeSingle()
  if (!membership) return null

  const { data: group, error: grpErr } = await supabase
    .from('groups')
    .select('*, group_members(*, profiles(id, name))')
    .eq('id', membership.group_id)
    .single()
  if (grpErr) throw grpErr

  return group as Group & { group_members: (Member & { profiles: { id: string; name: string } })[] }
}

function groupKey(userId: string | null) {
  return ['my-group', userId]
}

export function useMyGroup() {
  const user = useAuthStore((s) => s.user)
  return useQuery({
    queryKey: groupKey(user?.id ?? null),
    queryFn: () => fetchMyGroup(user!.id),
    enabled: !!user,
  })
}

export function useCreateGroup() {
  const qc = useQueryClient()
  const user = useAuthStore((s) => s.user)
  return useMutation({
    mutationFn: async (name: string) => {
      const uid = user!.id
      const { data: groupId, error } = await supabase.rpc('create_group', {
        group_name: name,
        user_id: uid,
      })
      if (error) throw error
      return groupId
    },
    onSuccess: () => {
      toast('Grupo criado!', 'success')
      qc.invalidateQueries({ queryKey: ['my-group'] })
    },
    onError: () => toast('Erro ao criar grupo', 'error'),
  })
}

export function useCreateInvite(groupId: string) {
  const user = useAuthStore((s) => s.user)
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (email?: string) => {
      const { data, error } = await supabase
        .from('invites')
        .insert({ group_id: groupId, created_by: user!.id, email, token: Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('') })
        .select()
        .single()
      if (error) throw error
      return data
    },
    onSuccess: () => {
      toast('Link de convite copiado!', 'success')
      qc.invalidateQueries({ queryKey: ['my-group'] })
    },
    onError: () => toast('Erro ao gerar convite', 'error'),
  })
}

export function useAcceptInvite() {
  const user = useAuthStore((s) => s.user)
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (token: string) => {
      const { data: invite, error: invErr } = await supabase
        .from('invites')
        .select('*')
        .eq('token', token)
        .is('used_at', null)
        .single()
      if (invErr) throw new Error('Convite inválido ou expirado')

      if (invite.email && invite.email !== user!.email) {
        throw new Error('Este convite é para outro email')
      }

      const { error: memErr } = await supabase
        .from('group_members')
        .insert({ group_id: invite.group_id, member_id: user!.id, role: 'member' })
      if (memErr) throw memErr

      const { error: updErr } = await supabase
        .from('invites')
        .update({ used_at: new Date().toISOString() })
        .eq('id', invite.id)
      if (updErr) throw updErr
    },
    onSuccess: () => {
      toast('Convite aceito! Bem-vindo(a) ao grupo.', 'success')
      qc.invalidateQueries({ queryKey: ['my-group'] })
    },
    onError: (err) => toast(err instanceof Error ? err.message : 'Erro ao aceitar convite', 'error'),
  })
}

export function useRemoveMember() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (memberId: string) => {
      const { error } = await supabase
        .from('group_members')
        .delete()
        .eq('id', memberId)
      if (error) throw error
    },
    onSuccess: () => {
      toast('Membro removido.', 'success')
      qc.invalidateQueries({ queryKey: ['my-group'] })
    },
    onError: () => toast('Erro ao remover membro', 'error'),
  })
}

export function useUpdateGroupName() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ groupId, name }: { groupId: string; name: string }) => {
      const { error } = await supabase
        .from('groups')
        .update({ name })
        .eq('id', groupId)
      if (error) throw error
    },
    onSuccess: () => {
      toast('Nome do grupo atualizado!', 'success')
      qc.invalidateQueries({ queryKey: ['my-group'] })
    },
    onError: () => toast('Erro ao renomear grupo', 'error'),
  })
}

export function useLeaveGroup() {
  const user = useAuthStore((s) => s.user)
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from('group_members')
        .delete()
        .eq('member_id', user!.id)
      if (error) throw error
    },
    onSuccess: () => {
      toast('Você saiu do grupo.', 'info')
      qc.invalidateQueries({ queryKey: ['my-group'] })
    },
    onError: () => toast('Erro ao sair do grupo', 'error'),
  })
}
