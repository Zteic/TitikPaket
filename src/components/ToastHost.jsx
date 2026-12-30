import Icon from './Icon'
import { useToast } from '../context/toastContext'

export default function ToastHost() {
  const { toast, dismiss } = useToast()
  if (!toast) return null
  return (
    <div className={`toast toast--${toast.tone}`} role="status" aria-live="polite">
      <Icon name={toast.tone === 'error' ? 'alert' : 'check'} size={16} strokeWidth={2.4} />
      <span>{toast.message}</span>
      {toast.action ? (
        <button
          type="button"
          className="toast-action"
          onClick={() => {
            toast.action.onClick?.()
            dismiss()
          }}
        >
          {toast.action.label}
        </button>
      ) : null}
    </div>
  )
}
