import { useEffect, useRef } from 'react'

// Dialog konfirmasi di dalam aplikasi. Tombol utama (pilihan aman)
// menerima fokus lebih dulu. Escape dan klik backdrop memilih pilihan
// aman, bukan pilihan merusak.
export function ConfirmDialog({
  open,
  title,
  message,
  children,
  primaryLabel,
  onPrimary,
  secondaryLabel,
  onSecondary,
  secondaryDanger = false,
}) {
  const primaryRef = useRef(null)
  const onPrimaryRef = useRef(onPrimary)
  useEffect(() => {
    onPrimaryRef.current = onPrimary
  }, [onPrimary])

  useEffect(() => {
    if (!open) return undefined
    primaryRef.current?.focus()
    const onKey = (event) => {
      if (event.key === 'Escape') {
        event.stopPropagation()
        onPrimaryRef.current?.()
      }
    }
    document.addEventListener('keydown', onKey, true)
    return () => document.removeEventListener('keydown', onKey, true)
  }, [open])

  if (!open) return null
  return (
    <div
      className="confirm-backdrop"
      role="presentation"
      onClick={() => onPrimary?.()}
    >
      <div
        className="confirm-dialog"
        role="alertdialog"
        aria-modal="true"
        aria-label={title}
        onClick={(event) => event.stopPropagation()}
      >
        <h3>{title}</h3>
        {message ? <p>{message}</p> : null}
        {children}
        <div className="confirm-actions">
          <button
            ref={primaryRef}
            type="button"
            className="btn btn--accent"
            onClick={onPrimary}
          >
            {primaryLabel}
          </button>
          {secondaryLabel ? (
            <button
              type="button"
              className={`btn ${secondaryDanger ? 'btn--danger-ghost' : 'btn--ghost'}`}
              onClick={onSecondary}
            >
              {secondaryLabel}
            </button>
          ) : null}
        </div>
      </div>
    </div>
  )
}

// Konfirmasi buang perubahan form yang belum disimpan.
export function DiscardConfirm({ open, onStay, onDiscard }) {
  return (
    <ConfirmDialog
      open={open}
      title="Buang perubahan yang belum disimpan?"
      message="Isian form ini belum tersimpan. Bila dibuang, perubahan tidak bisa dikembalikan."
      primaryLabel="Tetap di form"
      onPrimary={onStay}
      secondaryLabel="Buang perubahan"
      onSecondary={onDiscard}
      secondaryDanger
    />
  )
}

export default ConfirmDialog
