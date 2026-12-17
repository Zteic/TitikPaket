import { useEffect, useRef, useState } from 'react'
import Icon from './Icon'
import { useToast } from '../context/toastContext'
import { compressImage, loadRecipientPhoto } from '../lib/proofs'

export default function RecipientPhotoField({ recipientId, onChange }) {
  const { notify } = useToast()
  const inputRef = useRef(null)
  const [savedUrl, setSavedUrl] = useState('')
  const [previewUrl, setPreviewUrl] = useState('')
  const [removedSaved, setRemovedSaved] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let active = true
    let objectUrl = ''
    if (!recipientId) {
      return () => {}
    }
    loadRecipientPhoto(recipientId)
      .then((blob) => {
        if (!active || !blob) return
        objectUrl = URL.createObjectURL(blob)
        setSavedUrl(objectUrl)
      })
      .catch(() => {})
    return () => {
      active = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [recipientId])

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl)
    }
  }, [previewUrl])

  const photoUrl = previewUrl || (removedSaved ? '' : savedUrl)

  const handleFile = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setBusy(true)
    try {
      const blob = await compressImage(file, 1024, 0.76)
      setPreviewUrl(URL.createObjectURL(blob))
      onChange?.({ type: 'set', blob })
    } catch (error) {
      notify(error.message || 'Foto gagal diproses.', 'error')
    } finally {
      setBusy(false)
    }
  }

  const handleRemove = () => {
    if (previewUrl) {
      setPreviewUrl('')
      onChange?.(removedSaved ? { type: 'remove' } : null)
      return
    }
    if (savedUrl && !removedSaved) {
      setRemovedSaved(true)
      onChange?.({ type: 'remove' })
    }
  }

  return (
    <div className="photo-field">
      <span className="field-label">Foto rumah / penerima (opsional)</span>
      <div className="photo-field-body">
        {photoUrl ? (
          <img
            className="recipient-photo-preview"
            src={photoUrl}
            alt="Pratinjau foto rumah atau penerima"
          />
        ) : (
          <div className="photo-empty">
            <Icon name="camera" size={22} />
            <span>Belum ada foto</span>
          </div>
        )}
        <div className="photo-actions">
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={() => inputRef.current?.click()}
            disabled={busy}
          >
            <Icon name="camera" size={16} />
            {busy ? 'Memproses...' : photoUrl ? 'Ganti foto' : 'Tambahkan foto'}
          </button>
          {photoUrl ? (
            <button
              type="button"
              className="btn btn--danger-ghost btn--sm"
              onClick={handleRemove}
              disabled={busy}
            >
              <Icon name="trash" size={16} />
              Hapus
            </button>
          ) : null}
        </div>
      </div>
      <input
        ref={inputRef}
        className="photo-input"
        type="file"
        accept="image/*"
        onChange={handleFile}
      />
      <p className="field-hint">
        Opsional. Bisa dari kamera atau galeri, tersimpan di perangkat ini saja.
      </p>
    </div>
  )
}
