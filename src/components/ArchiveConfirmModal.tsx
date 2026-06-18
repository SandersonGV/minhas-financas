type Props = {
  expenseName: string
  onConfirm: () => void
  onClose: () => void
}

export default function ArchiveConfirmModal({ expenseName, onConfirm, onClose }: Props) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div className="card w-full max-w-sm space-y-4" onClick={(e) => e.stopPropagation()}>
        <h3 className="text-lg font-serif">Arquivar despesa</h3>
        <p className="text-sm text-muted">Tem certeza que deseja arquivar <strong>{expenseName}</strong>?</p>
        <div className="flex gap-2">
          <button onClick={onClose} className="btn-secondary flex-1">Cancelar</button>
          <button onClick={onConfirm} className="btn-primary flex-1 bg-danger hover:opacity-90">Arquivar</button>
        </div>
      </div>
    </div>
  )
}
