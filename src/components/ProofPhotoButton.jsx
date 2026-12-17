import { useEffect, useRef, useState } from 'react'
import Icon from './Icon'
import { useToast } from '../context/toastContext'
import { compressImage, loadProof, removeProof, saveProof } from '../lib/proofs'

// Foto bukti langsung tersimpan. Bila foto lama gagal dimuat, tombol
// dikunci supaya foto lama tidak tertimpa tanpa terlihat.
export default function ProofPhotoButton({ packageId, compact = false }) {
  const { notify } = useToast()
  const inputRef = useRef(null)
  const [photoUrl, setPhotoUrl] = useState('')
  const [photoBlob, setPhotoBlob] = useState(null)
  const [loadError, setLoadError] = useState('')
  const [version, setVersion] = useState(0)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let active = true
    let objectUrl = ''
    loadProof(packageId)
      .then((blob) => {
        if (!active) return
        setLoadError('')
        setPhotoBlob(blob || null)
        if (blob) {
          objectUrl = URL.createObjectURL(blob)
          setPhotoUrl(objectUrl)
        } else {
          setPhotoUrl('')
        }
      })
      .catch(() => {
        if (!active) return
        setPhotoUrl('')
        setLoadError(
          'Foto bukti gagal dimuat. Tombol dikunci supaya foto lama tidak tertimpa.',
        )
      })
    return () => {
      active = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [packageId, version])

  const locked = Boolean(loadError)

  const handleFile = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file || locked) return
    const previousBlob = photoBlob
    setBusy(true)
    try {
      const blob = await compressImage(file)
      await saveProof(packageId, blob)
      setVersion((value) => value + 1)
      notify('Foto bukti tersimpan.', 'default', {
        label: 'Urungkan',
        onClick: async () => {
          try {
            if (previousBlob) await saveProof(packageId, previousBlob)
            else await removeProof(packageId)
            setVersion((value) => value + 1)
          } catch {
            notify('Foto bukti gagal dikembalikan.', 'error')
          }
        },
      })
    } catch (error) {
      notify(
        error.message ||
          'Foto bukti gagal disimpan. Penyimpanan mungkin penuh.',
        'error',
      )
    } finally {
      setBusy(false)
    }
  }

  const handleRemove = async () => {
    if (locked) return
    if (!window.confirm('Hapus foto bukti pengiriman ini?')) return
    const previousBlob = photoBlob
    setBusy(true)
    try {
      await removeProof(packageId)
      setVersion((value) => value + 1)
      notify('Foto bukti dihapus.', 'default', {
        label: 'Urungkan',
        onClick: async () => {
          if (!previousBlob) return
          try {
            await saveProof(packageId, previousBlob)
            setVersion((value) => value + 1)
          } catch {
            notify('Foto bukti gagal dikembalikan.', 'error')
          }
        },
      })
    } catch (error) {
      notify(error.message || 'Foto bukti gagal dihapus.', 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className={`proof-block${compact ? ' proof-block--compact' : ''}`}>
      {photoUrl ? (
        <img className="proof-thumb" src={photoUrl} alt="Foto bukti pengiriman" />
      ) : null}
      <div className="proof-actions">
        <label className={`proof-upload${busy || locked ? ' is-busy' : ''}`}>
          <Icon name="camera" size={16} strokeWidth={2.2} />
          <span>{busy ? 'Memproses...' : photoUrl ? 'Ganti foto' : 'Foto bukti'}</span>
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            capture="environment"
            disabled={busy || locked}
            onChange={handleFile}
          />
        </label>
        {photoUrl ? (
          <button
            type="button"
            className="proof-remove"
            disabled={busy || locked}
            onClick={handleRemove}
            aria-label="Hapus foto bukti"
          >
            <Icon name="trash" size={15} strokeWidth={2.2} />
          </button>
        ) : null}
      </div>
      {loadError ? (
        <p className="save-warning" role="alert">
          {loadError}{' '}
          <button
            type="button"
            className="link-btn"
            onClick={() => setVersion((value) => value + 1)}
          >
            Coba muat lagi
          </button>
        </p>
      ) : (
        <p className="field-hint save-pattern-hint">Foto langsung tersimpan.</p>
      )}
    </div>
  )
}
