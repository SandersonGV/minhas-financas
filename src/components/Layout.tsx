import { useState } from 'react'
import { Outlet } from 'react-router-dom'
import ToastContainer from './ToastContainer'
import Sidebar from './Sidebar'
import NotificationCenter from './NotificationCenter'

export default function Layout() {
  const [menuOpen, setMenuOpen] = useState(false)

  return (
    <div className="min-h-screen">
      {/* Desktop sidebar */}
      <div className="fixed top-0 left-0 bottom-0 w-60 bg-bg-card border-r border-text-muted/10 flex flex-col z-30 max-lg:hidden">
        <div className="p-5 border-b border-text-muted/10 flex items-center justify-between">
          <h1 className="text-lg font-serif font-semibold">Minhas Finanças</h1>
          <NotificationCenter />
        </div>
        <Sidebar />
      </div>

      {/* Mobile overlay */}
      {menuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/60" onClick={() => setMenuOpen(false)} />
          <div className="absolute top-0 left-0 bottom-0 w-60 bg-bg-card border-r border-text-muted/10 flex flex-col z-50">
            <div className="p-5 border-b border-text-muted/10 flex items-center justify-between">
              <h1 className="text-lg font-serif font-semibold">Minhas Finanças</h1>
              <button onClick={() => setMenuOpen(false)} className="text-muted text-xl leading-none p-1">&times;</button>
            </div>
            <Sidebar onClose={() => setMenuOpen(false)} />
          </div>
        </div>
      )}

      <main className="lg:ml-60 p-4 sm:p-6 space-y-6 max-w-4xl min-h-screen">
        <div className="flex items-center justify-between gap-3 lg:hidden">
          <div className="flex items-center gap-3">
            <button onClick={() => setMenuOpen(true)} className="text-xl p-1 -ml-1" aria-label="Menu">☰</button>
            <h1 className="text-lg font-serif font-semibold">Minhas Finanças</h1>
          </div>
          <NotificationCenter />
        </div>
        <Outlet />
      </main>
      <ToastContainer />
    </div>
  )
}
