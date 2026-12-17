import { useEffect, useRef, useState } from 'react'
import Icon from './Icon'

const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

export default function Sheet({ open, title, onClose, children, footer }) {
  const sheetRef = useRef(null)
  const dragRef = useRef(null)
  const [dragY, setDragY] = useState(0)
  const onCloseRef = useRef(onClose)
  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  useEffect(() => {
    if (!open) return undefined
    const previouslyFocused = document.activeElement
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const sheet = sheetRef.current
    const firstField = sheet?.querySelector(
      'input:not([type="hidden"]):not([disabled]), textarea:not([disabled]), select:not([disabled])',
    )
    ;(firstField || sheet?.querySelector(FOCUSABLE) || sheet)?.focus?.()

    const onKey = (event) => {
      if (event.key === 'Escape') {
        onCloseRef.current?.()
        return
      }
      if (event.key !== 'Tab' || !sheetRef.current) return
      const focusable = [...sheetRef.current.querySelectorAll(FOCUSABLE)].filter(
        (node) => node.offsetParent !== null || node === document.activeElement,
      )
      if (!focusable.length) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = previousOverflow
      if (previouslyFocused?.isConnected) previouslyFocused.focus?.()
    }
  }, [open])

  if (!open) return null

  return (
    <div className="sheet-backdrop" onClick={onClose} role="presentation">
      <div
        ref={sheetRef}
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        onClick={(event) => event.stopPropagation()}
        style={
          dragY
            ? { transform: `translateY(${dragY}px)`, transition: 'none' }
            : undefined
        }
      >
        <div
          className="sheet-handle-zone"
          aria-hidden="true"
          onPointerDown={(event) => {
            dragRef.current = { y: event.clientY }
            event.currentTarget.setPointerCapture?.(event.pointerId)
          }}
          onPointerMove={(event) => {
            if (!dragRef.current) return
            setDragY(Math.max(0, event.clientY - dragRef.current.y))
          }}
          onPointerUp={() => {
            const shouldClose = dragY > 90
            dragRef.current = null
            setDragY(0)
            // Jalur tutup yang sama dengan backdrop dan tombol tutup,
            // jadi dirty check form tetap bertanya sebelum membuang.
            if (shouldClose) onClose?.()
          }}
          onPointerCancel={() => {
            dragRef.current = null
            setDragY(0)
          }}
        >
          <div className="sheet-handle" />
        </div>
        <header className="sheet-header">
          <h2>{title}</h2>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Tutup"
          >
            <Icon name="close" size={20} />
          </button>
        </header>
        <div className="sheet-body">{children}</div>
        {footer ? <div className="sheet-footer">{footer}</div> : null}
      </div>
    </div>
  )
}
