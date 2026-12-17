import { useCallback, useEffect, useRef, useState } from 'react'
import Icon from './Icon'

// Viewer foto full-screen: geser (swipe/drag) atau panah tengah kiri/kanan
// untuk pindah foto. Tidak loop: panah nonaktif di foto pertama/terakhir.
// Penunjuk posisi berupa angka dan titik. Ketuk dua kali atau tombol
// Perbesar untuk zoom, lalu geser untuk mengintip bagian foto.
export default function PhotoViewer({ photos, index, onIndexChange, onClose }) {
  const [dragX, setDragX] = useState(0)
  const [zoomed, setZoomed] = useState(false)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const startRef = useRef(null)


  const go = useCallback(
    (next) => {
      const clamped = Math.max(0, Math.min(photos.length - 1, next))
      if (clamped !== index) {
        setZoomed(false)
        setPan({ x: 0, y: 0 })
        setDragX(0)
        onIndexChange(clamped)
      }
    },
    [index, onIndexChange, photos.length],
  )

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'Escape') onClose()
      if (event.key === 'ArrowLeft') go(index - 1)
      if (event.key === 'ArrowRight') go(index + 1)
    }
    window.addEventListener('keydown', onKey)
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = previousOverflow
    }
  }, [go, index, onClose])

  if (!photos.length) return null

  const handlePointerDown = (event) => {
    startRef.current = {
      x: event.clientX,
      y: event.clientY,
      panX: pan.x,
      panY: pan.y,
    }
    event.currentTarget.setPointerCapture?.(event.pointerId)
  }

  const handlePointerMove = (event) => {
    if (!startRef.current) return
    if (zoomed) {
      setPan({
        x: startRef.current.panX + event.clientX - startRef.current.x,
        y: startRef.current.panY + event.clientY - startRef.current.y,
      })
      return
    }
    setDragX(event.clientX - startRef.current.x)
  }

  const endDrag = (event) => {
    if (!startRef.current) return
    const dx = event.clientX - startRef.current.x
    startRef.current = null
    setDragX(0)
    if (zoomed) return
    if (dx <= -48) go(index + 1)
    else if (dx >= 48) go(index - 1)
  }

  const toggleZoom = () => {
    setZoomed((value) => !value)
    setPan({ x: 0, y: 0 })
    setDragX(0)
  }

  return (
    <div
      className="photo-viewer"
      role="dialog"
      aria-modal="true"
      aria-label="Lihat foto penerima"
    >
      <button
        type="button"
        className="photo-viewer-close"
        onClick={onClose}
        aria-label="Tutup foto"
      >
        <Icon name="close" size={22} strokeWidth={2.4} />
      </button>

      <div
        className="photo-viewer-stage"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onDoubleClick={toggleZoom}
      >
        <div
          className="photo-viewer-track"
          style={{
            transform: `translateX(calc(${-index * 100}% + ${dragX}px))`,
            transition: dragX ? 'none' : 'transform 0.28s ease',
          }}
        >
          {photos.map((photo, photoIndex) => (
            <div className="photo-viewer-slide" key={photo.id || photoIndex}>
              <img
                src={photo.url}
                alt={`Foto penerima ${photoIndex + 1}`}
                draggable="false"
                style={
                  photoIndex === index && zoomed
                    ? {
                        transform: `translate(${pan.x}px, ${pan.y}px) scale(2)`,
                        cursor: 'grab',
                      }
                    : undefined
                }
              />
            </div>
          ))}
        </div>
      </div>

      <div className="photo-viewer-meta">
        <span role="status">
          Foto {index + 1} dari {photos.length}
        </span>
        <button
          type="button"
          className="photo-viewer-zoom"
          onClick={toggleZoom}
          aria-pressed={zoomed}
        >
          {zoomed ? 'Perkecil' : 'Perbesar'}
        </button>
      </div>

      {photos.length > 1 ? (
        <>
          <button
            type="button"
            className="photo-viewer-arrow photo-viewer-arrow--left"
            onClick={() => go(index - 1)}
            disabled={index === 0}
            aria-label="Foto sebelumnya"
          >
            <Icon name="chevronLeft" size={26} strokeWidth={2.4} />
          </button>
          <button
            type="button"
            className="photo-viewer-arrow photo-viewer-arrow--right"
            onClick={() => go(index + 1)}
            disabled={index === photos.length - 1}
            aria-label="Foto berikutnya"
          >
            <Icon name="chevronRight" size={26} strokeWidth={2.4} />
          </button>
          <div className="photo-viewer-dots" aria-hidden="true">
            {photos.map((photo, photoIndex) => (
              <span
                key={photo.id || photoIndex}
                className={photoIndex === index ? 'is-active' : ''}
              />
            ))}
          </div>
        </>
      ) : null}
    </div>
  )
}
