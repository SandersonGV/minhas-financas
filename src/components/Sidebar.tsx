import { NavLink } from 'react-router-dom'
import { useAuthStore } from '../stores/authStore'
import { useProfile } from '../hooks/useUser'

const links = [
  { to: '/', label: 'Dashboard', icon: '📊' },
  { to: '/investimentos', label: 'Investimentos', icon: '📈' },
  { to: '/nova-despesa', label: 'Nova Despesa', icon: '➕' },
  { to: '/membros', label: 'Membros', icon: '👥' },
  { to: '/perfil', label: 'Configurações', icon: '⚙️' },
]

export default function Sidebar({ onClose }: { onClose?: () => void }) {
  const signOut = useAuthStore((s) => s.signOut)
  const { data: profile } = useProfile()

  return (
    <>
      <nav className="flex-1 p-3 space-y-1">
        {links.map((l) => (
          <NavLink
            key={l.to}
            to={l.to}
            end={l.to === '/'}
            onClick={onClose}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition ${
                isActive ? 'bg-accent/15 text-accent font-medium' : 'text-muted hover:bg-bg-elevated hover:text-text'
              }`
            }
          >
            <span>{l.icon}</span>
            <span>{l.label}</span>
          </NavLink>
        ))}
      </nav>
      <div className="p-4 border-t border-text-muted/10">
        <p className="text-xs text-muted mb-2 truncate">{profile?.name ?? 'Usuário'}</p>
        <button onClick={() => { signOut(); onClose?.() }} className="text-xs text-danger hover:underline w-full text-left">
          Sair
        </button>
      </div>
    </>
  )
}
