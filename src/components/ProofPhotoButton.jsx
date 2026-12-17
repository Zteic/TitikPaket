import { useEffect, useRef, useState } from 'react'
import Icon from './Icon'
import { useToast } from '../context/toastContext'
import { compressImage, loadProof, removeProof, saveProof } from '../lib/proofs'

export default function ProofPhotoButton({ packageId, compact = false }) {
  const { notify } = useToast()
  const inputRef = useRef(null)
  const [photoUrl, setPhotoUrl] = useState('')
  const [version, setVersion] = useState(0)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let active = true
    let objectUrl = ''
    loadProof(packageId)
      .then((blob) => {
        if (!active) return
        if (blob) {
          objectUrl = URL.createObjectURL(blob)
          setPhotoUrl(objectUrl)
        } else {
          setPhotoUrl('')
        }
      })
      .catch(() => {
        if (active) setPhotoUrl('')
      })
    return () => {
      active = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [packageId, version])

  const handleFile = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setBusy(true)
    try {
      const blob = await compressImage(file)
      await saveProof(packageId, blob)
      setVersion((value) => value + 1)
      notify('Foto bukti tersimpan.')
    } catch (error) {
      notify(error.message || 'Foto bukti gagal disimpan.', 'error')
    } finally {
      setBusy(false)
    }
  }

  const handleRemove = async () => {
    setBusy(true)
    try {
      await removeProof(packageId)
      setVersion((value) => value + 1)
      notify('Foto bukti dihapus.')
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
        <label className={`proof-upload${busy ? ' is-busy' : ''}`}>
          <Icon name="camera" size={16} strokeWidth={2.2} />
          <span>{busy ? 'Memproses...' : photoUrl ? 'Ganti foto' : 'Foto bukti'}</span>
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            capture="environment"
            disabled={busy}
            onChange={handleFile}
          />
        </label>
        {photoUrl ? (
          <button
            type="button"
            className="proof-remove"
            disabled={busy}
            onClick={handleRemove}
            aria-label="Hapus foto bukti"
          >
            <Icon name="trash" size={15} strokeWidth={2.2} />
          </button>
        ) : null}
      </div>
    </div>
  )
}
