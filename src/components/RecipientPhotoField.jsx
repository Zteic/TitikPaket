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
// - initialBlobs: draft foto dari form yang dibuka kembali (misalnya
//   setelah memilih titik di peta), supaya draft tidak hilang.
// Bila galeri gagal dimuat, galeri dikunci supaya foto lama tidak
// tertimpa. Bila simpan gagal, tampilan dikembalikan ke keadaan lama.
export default function RecipientPhotoField({
  recipientId,
  onChange,
  immediate = false,
  editable = true,
  hideWhenEmpty = false,
  initialBlobs = null,
}) {
  const { notify } = useToast()
  const inputRef = useRef(null)
  const itemsRef = useRef([])
  const initialBlobsRef = useRef(initialBlobs)
  const [items, setItems] = useState(() =>
    initialBlobs?.length ? initialBlobs.map(toItem) : [],
  )
  const [loaded, setLoaded] = useState(!recipientId || Boolean(initialBlobs))
  const [loadError, setLoadError] = useState('')
  const [saveError, setSaveError] = useState('')
  const [busy, setBusy] = useState(false)
  const [viewerIndex, setViewerIndex] = useState(null)
  const [loadAttempt, setLoadAttempt] = useState(0)
  const initialSetRef = useRef(
    initialBlobs ? new Set(initialBlobs) : recipientId ? null : new Set(),
  )

  useEffect(() => {
    itemsRef.current = items
  }, [items])

  useEffect(() => {
    let active = true
    if (!recipientId || initialBlobsRef.current) return () => {}
    loadRecipientPhotos(recipientId)
      .then((blobs) => {
        if (!active) return
        initialSetRef.current = new Set(blobs)
        setItems(blobs.map(toItem))
        setLoaded(true)
        setLoadError('')
      })
      .catch(() => {
        if (!active) return
        setLoaded(true)
        setLoadError(
          'Foto penerima gagal dimuat. Galeri dikunci supaya foto lama tidak tertimpa. Coba muat lagi.',
        )
      })
    return () => {
      active = false
    }
  }, [recipientId, loadAttempt])

  useEffect(
    () => () => {
      itemsRef.current.forEach((item) => URL.revokeObjectURL(item.url))
    },
    [],
  )

  const locked = Boolean(loadError) || !loaded

  const commit = useCallback(
    async (nextItems, previousItems) => {
      setItems(nextItems)
      const blobs = nextItems.map((item) => item.blob)
      if (immediate && recipientId) {
        try {
          await saveRecipientPhotos(recipientId, blobs)
          setSaveError('')
          return true
        } catch (error) {
          // Kembalikan tampilan: foto yang gagal disimpan tidak boleh
          // terlihat sudah tersimpan.
          setItems(previousItems)
          setSaveError(
            'Foto gagal disimpan di perangkat. Tampilan dikembalikan seperti semula. Penyimpanan mungkin penuh, kosongkan ruang lalu coba lagi.',
          )
          notify(error.message || 'Foto penerima gagal disimpan.', 'error')
          return false
        }
      }
      const initialSet = initialSetRef.current
      const dirty =
        !initialSet ||
        blobs.length !== initialSet.size ||
        blobs.some((blob) => !initialSet.has(blob))
      onChange?.({ type: 'set', blobs, dirty })
      return true
    },
    [immediate, notify, onChange, recipientId],
  )

  const handleFiles = async (event) => {
    const files = [...(event.target.files || [])]
    event.target.value = ''
    if (!files.length || locked) return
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
      const previous = items
      const saved = await commit([...items, ...newItems], previous)
      if (saved && immediate) notify('Foto penerima tersimpan.')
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

  const handleRemove = async (item) => {
    if (locked) return
    const previous = items
    const next = items.filter((entry) => entry.id !== item.id)
    const saved = await commit(next, previous)
    if (!saved) return
    notify('Foto penerima dihapus.', 'default', {
      label: 'Urungkan',
      onClick: () => {
        commit(previous, next)
      },
    })
  }

  if (hideWhenEmpty && loaded && !loadError && items.length === 0) return null

  const full = items.length >= MAX_RECIPIENT_PHOTOS

  return (
    <div className="photo-field">
      <span className="field-label">
        Foto penerima / rumah / patokan
        {editable ? ` (maks ${MAX_RECIPIENT_PHOTOS})` : ''}
      </span>
      {editable ? (
        <p className="field-hint save-pattern-hint">
          {immediate
            ? 'Foto langsung tersimpan.'
            : 'Foto tersimpan setelah menekan Simpan.'}
        </p>
      ) : null}
      {loadError ? (
        <div className="save-warning" role="alert">
          <span>{loadError}</span>
          <button
            type="button"
            className="link-btn"
            onClick={() => {
              setLoaded(false)
              setLoadError('')
              setLoadAttempt((value) => value + 1)
            }}
          >
            Coba muat lagi
          </button>
        </div>
      ) : null}
      {saveError ? (
        <p className="save-warning" role="alert">
          {saveError}
        </p>
      ) : null}
      {!loaded ? <p className="field-hint">Memuat foto...</p> : null}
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
                disabled={busy || locked}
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
            disabled={busy || locked}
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
      {viewerIndex !== null && items.length ? (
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
