import Icon from './Icon'
import { useToast } from '../context/toastContext'

export default function ToastHost() {
  const { toasts, dismiss } = useToast()
  if (!toasts?.length) return null
  return (
    <div className="toast-stack">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`toast toast--${toast.tone}`}
          role="status"
          aria-live="polite"
        >
          <Icon
            name={toast.tone === 'error' ? 'alert' : 'check'}
            size={16}
            strokeWidth={2.4}
          />
          <span>{toast.message}</span>
          {toast.action ? (
            <button
              type="button"
              className="toast-action"
              onClick={() => {
                toast.action.onClick?.()
                dismiss(toast.id)
              }}
            >
              {toast.action.label}
            </button>
          ) : null}
          <button
            type="button"
            className="toast-close"
            onClick={() => dismiss(toast.id)}
            aria-label="Tutup pemberitahuan"
          >
            <Icon name="close" size={13} strokeWidth={2.6} />
          </button>
        </div>
      ))}
    </div>
  )
}
