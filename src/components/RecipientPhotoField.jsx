import { useCallback, useEffect, useRef, useState } from 'react'
import Icon from './Icon'
import PhotoViewer from './PhotoViewer'
import { useToast } from '../context/toastContext'
import {
  MAX_RECIPIENT_PHOTOS,
  compressImage,
  loadRecipientPhotos,
  saveRecipientPhotos,
} from '../lib/proofs'

let itemCounter = 0
function toItem(blob) {
  itemCounter += 1
  return { id: `photo-${itemCounter}`, blob, url: URL.createObjectURL(blob) }
}

// Galeri foto penerima maksimal 5: thumbnail sejajar (tidak ditumpuk),
// ketuk untuk lihat full-screen dan geser ke foto lain.
// - immediate: perubahan langsung disimpan (sheet data penerima).
// - onChange: perubahan diteruskan ke form, disimpan saat form disubmit.
// - editable false: hanya tampil (sheet antar dari Peta).
export default function RecipientPhotoField({
  recipientId,
  onChange,
  immediate = false,
  editable = true,
  hideWhenEmpty = false,
}) {
  const { notify } = useToast()
  const inputRef = useRef(null)
  const itemsRef = useRef([])
  const [items, setItems] = useState([])
  const [loaded, setLoaded] = useState(!recipientId)
  const [busy, setBusy] = useState(false)
  const [viewerIndex, setViewerIndex] = useState(null)

  useEffect(() => {
    itemsRef.current = items
  }, [items])

  useEffect(() => {
    let active = true
    if (!recipientId) return () => {}
    loadRecipientPhotos(recipientId)
      .then((blobs) => {
        if (!active) return
        setItems(blobs.map(toItem))
        setLoaded(true)
      })
      .catch(() => {
        if (active) setLoaded(true)
      })
    return () => {
      active = false
    }
  }, [recipientId])

  useEffect(
    () => () => {
      itemsRef.current.forEach((item) => URL.revokeObjectURL(item.url))
    },
    [],
  )

  const commit = useCallback(
    (nextItems) => {
      setItems(nextItems)
      const blobs = nextItems.map((item) => item.blob)
      if (immediate && recipientId) {
        saveRecipientPhotos(recipientId, blobs).catch((error) => {
          notify(error.message || 'Foto penerima gagal disimpan.', 'error')
        })
      } else {
        onChange?.({ type: 'set', blobs })
      }
    },
    [immediate, notify, onChange, recipientId],
  )

  const handleFiles = async (event) => {
    const files = [...(event.target.files || [])]
    event.target.value = ''
    if (!files.length) return
    const slots = MAX_RECIPIENT_PHOTOS - items.length
    if (slots <= 0) {
      notify(`Maksimal ${MAX_RECIPIENT_PHOTOS} foto per penerima.`, 'error')
      return
    }
    const accepted = files.slice(0, slots)
    setBusy(true)
    try {
      const newItems = []
      for (const file of accepted) {
        const blob = await compressImage(file, 1024, 0.76)
        newItems.push(toItem(blob))
      }
      commit([...items, ...newItems])
      if (files.length > accepted.length) {
        notify(
          `Hanya ${accepted.length} foto ditambahkan. Maksimal ${MAX_RECIPIENT_PHOTOS} foto per penerima.`,
        )
      }
    } catch (error) {
      notify(error.message || 'Foto gagal diproses.', 'error')
    } finally {
      setBusy(false)
    }
  }

  const handleRemove = (item) => {
    if (!window.confirm('Hapus foto ini?')) return
    URL.revokeObjectURL(item.url)
    commit(items.filter((entry) => entry.id !== item.id))
  }

  if (hideWhenEmpty && loaded && items.length === 0) return null

  const full = items.length >= MAX_RECIPIENT_PHOTOS

  return (
    <div className="photo-field">
      <span className="field-label">
        Foto penerima / rumah / patokan
        {editable ? ` (maks ${MAX_RECIPIENT_PHOTOS})` : ''}
      </span>
      <div className="photo-gallery">
        {items.map((item, index) => (
          <div className="photo-thumb" key={item.id}>
            <button
              type="button"
              className="photo-thumb-btn"
              onClick={() => setViewerIndex(index)}
              aria-label={`Lihat foto penerima ${index + 1}`}
            >
              <img src={item.url} alt={`Foto penerima ${index + 1}`} />
            </button>
            {editable ? (
              <button
                type="button"
                className="photo-thumb-remove"
                onClick={() => handleRemove(item)}
                disabled={busy}
                aria-label={`Hapus foto penerima ${index + 1}`}
              >
                <Icon name="close" size={13} strokeWidth={2.6} />
              </button>
            ) : null}
          </div>
        ))}
        {editable && !full ? (
          <button
            type="button"
            className="photo-add"
            onClick={() => inputRef.current?.click()}
            disabled={busy}
            aria-label="Tambahkan foto penerima"
          >
            <Icon name="camera" size={20} />
            <span>{busy ? 'Memproses...' : 'Tambah foto'}</span>
          </button>
        ) : null}
        {items.length === 0 && !editable ? (
          <div className="photo-empty">
            <Icon name="camera" size={22} />
            <span>Belum ada foto</span>
          </div>
        ) : null}
      </div>
      {editable ? (
        <>
          <input
            ref={inputRef}
            className="photo-input"
            type="file"
            accept="image/*"
            multiple
            onChange={handleFiles}
          />
          <p className="field-hint">
            {full
              ? `Sudah ${MAX_RECIPIENT_PHOTOS} foto, batas maksimal. Hapus satu foto untuk mengganti.`
              : 'Bisa dari kamera atau galeri. Ketuk foto untuk melihat besar dan geser ke foto lain. Tersimpan di perangkat ini saja.'}
          </p>
        </>
      ) : null}
      {viewerIndex !== null ? (
        <PhotoViewer
          photos={items}
          index={Math.min(viewerIndex, items.length - 1)}
          onIndexChange={setViewerIndex}
          onClose={() => setViewerIndex(null)}
        />
      ) : null}
    </div>
  )
}
