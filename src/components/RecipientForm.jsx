import { useState } from 'react'
import Sheet from './Sheet'
import Icon from './Icon'
import RecipientPhotoField from './RecipientPhotoField'
import FormWarnings from './FormWarnings'
import { usePackages } from '../context/packagesContext'
import { useToast } from '../context/toastContext'
import { DiscardConfirm } from './ConfirmDialog'
import { formatCoordinate } from '../lib/utils'
import { isDirty } from '../lib/uxSafety'

export default function RecipientForm({
  open,
  initial,
  baseline,
  recipientId,
  recipients = [],
  onClose,
  onSubmit,
  onPickOnMap,
}) {
  const { locate, locating } = usePackages()
  const { notify } = useToast()
  const [name, setName] = useState(initial?.name || '')
  const [phone, setPhone] = useState(initial?.phone || '')
  const [address, setAddress] = useState(initial?.address || '')
  const [note, setNote] = useState(initial?.note || '')
  const [lat, setLat] = useState(Number.isFinite(Number(initial?.lat)) ? Number(initial.lat) : null)
  const [lng, setLng] = useState(Number.isFinite(Number(initial?.lng)) ? Number(initial.lng) : null)
  const [photoChange, setPhotoChange] = useState(initial?.photoChange || null)
  const [error, setError] = useState('')
  const [discardOpen, setDiscardOpen] = useState(false)

  const hasLocation = Number.isFinite(lat) && Number.isFinite(lng)

  const draft = () => ({
    name,
    phone,
    address,
    note,
    lat: hasLocation ? lat : null,
    lng: hasLocation ? lng : null,
    photoChange,
  })

  const baseSource = baseline || initial || {}
  const dirty =
    isDirty(
      {
        name: baseSource.name || '',
        phone: baseSource.phone || '',
        address: baseSource.address || '',
        note: baseSource.note || '',
        lat: baseSource.lat ?? null,
        lng: baseSource.lng ?? null,
      },
      { name, phone, address, note, lat, lng },
    ) || Boolean(photoChange?.dirty)

  const requestClose = () => {
    if (dirty) setDiscardOpen(true)
    else onClose()
  }

  const handleUseMyLocation = async () => {
    try {
      const point = await locate()
      setLat(point.lat)
      setLng(point.lng)
      notify('Titik GPS dipilih, tersimpan setelah menekan Simpan.')
    } catch (err) {
      notify(err.message || 'Gagal mengambil lokasi.', 'error')
    }
  }

  const handleSubmit = (event) => {
    event.preventDefault()
    if (!name.trim()) {
      setError('Nama penerima wajib diisi.')
      return
    }
    if (!hasLocation) {
      setError('Lokasi pin wajib diatur lewat GPS atau tap peta.')
      return
    }
    onSubmit(
      {
        name: name.trim(),
        phone: phone.trim(),
        address: address.trim(),
        note: note.trim(),
        lat,
        lng,
      },
      photoChange,
    )
  }

  return (
    <Sheet open={open} title="Ubah data penerima" onClose={requestClose}>
      <form className="form" onSubmit={handleSubmit}>
        <label className="field">
          <span>Nama penerima *</span>
          <input
            type="text"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="cth. Budi Santoso"
            autoComplete="name"
          />
        </label>

        <FormWarnings
          recipients={recipients}
          phone={phone}
          excludeId={recipientId || null}
        />

        <label className="field">
          <span>No. telepon</span>
          <input
            type="tel"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            placeholder="cth. 0812 3456 7890"
            inputMode="tel"
            autoComplete="tel"
          />
        </label>

        <label className="field">
          <span>Alamat / patokan</span>
          <textarea
            value={address}
            onChange={(event) => setAddress(event.target.value)}
            placeholder="cth. Jl. Melati No. 12, pagar hijau, RT 03"
            rows={2}
          />
        </label>

        <label className="field">
          <span>Catatan penerima</span>
          <input
            type="text"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="cth. langganan bulanan, rumah kos"
          />
        </label>

        <RecipientPhotoField
          recipientId={recipientId}
          initialBlobs={initial?.photoChange?.blobs || null}
          onChange={(change) =>
            setPhotoChange((prev) => ({
              ...change,
              dirty: change.dirty || Boolean(prev?.dirty),
            }))
          }
        />

        <div className="field">
          <span>Lokasi pin *</span>
          <div className="coords-chip">
            <Icon name="pin" size={16} />
            <span>
              {hasLocation
                ? `${formatCoordinate(lat)}, ${formatCoordinate(lng)}`
                : 'Belum diatur'}
            </span>
          </div>
          <div className="btn-row">
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={handleUseMyLocation}
              disabled={locating}
            >
              <Icon name="locate" size={16} />
              {locating ? 'Mengambil lokasi...' : 'Gunakan lokasi saya'}
            </button>
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={() => onPickOnMap(draft())}
            >
              <Icon name="map" size={16} />
              Pilih di peta
            </button>
          </div>
          <small className="field-hint">
            Titik baru tersimpan setelah menekan Simpan perubahan. Lokasi
            ini otomatis dipakai saat penerima dipilih untuk antar.
          </small>
        </div>

        <p className="field-hint">
          Perubahan berlaku untuk pesanan baru. Paket lama tetap menyimpan data
          saat pesanan dibuat.
        </p>

        {error ? <p className="form-error">{error}</p> : null}

        <div className="form-actions">
          <button type="button" className="btn btn--ghost" onClick={requestClose}>
            Batal
          </button>
          <button type="submit" className="btn btn--accent">
            <Icon name="check" size={17} strokeWidth={2.4} />
            Simpan perubahan
          </button>
        </div>
      </form>
      <DiscardConfirm
        open={discardOpen}
        onStay={() => setDiscardOpen(false)}
        onDiscard={() => {
          setDiscardOpen(false)
          onClose()
        }}
      />
    </Sheet>
  )
}
