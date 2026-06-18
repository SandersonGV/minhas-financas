import { useToastStore } from '../stores/toastStore'
import type { ToastType } from '../stores/toastStore'

export function toast(message: string, type: ToastType = 'info') {
  useToastStore.getState().add(message, type)
}
