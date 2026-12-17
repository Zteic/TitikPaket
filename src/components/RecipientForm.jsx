import { useState } from 'react'
import Sheet from './Sheet'
import Icon from './Icon'
import RecipientPhotoField from './RecipientPhotoField'
import FormWarnings from './FormWarnings'
import { usePackages } from '../context/packagesContext'
import { useToast } from '../context/toastContext'
import { DiscardConfirm, ConfirmDialog } from './ConfirmDialog'
import { recipientKey } from '../lib/recipient'
import { isDirty, recipientChanges } from '../lib/uxSafety'
import { gpsErrorMessage } from '../lib/uxRilis2'
import { formatCoordinate } from '../lib/utils'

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
  const [overwritePreview, setOverwritePreview] = useState(null)
  const isNew = !recipientId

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
      notify(gpsErrorMessage(err), 'error')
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
    const data = {
      name: name.trim(),
      phone: phone.trim(),
      address: address.trim(),
      note: note.trim(),
      lat,
      lng,
    }
    if (isNew) {
      const existing = recipients.find(
        (item) => recipientKey(item) === recipientKey(data),
      )
      const changes = existing
        ? recipientChanges(existing, data, {
            photoAdditions: photoChange?.blobs?.length || 0,
          })
        : []
      if (existing && changes.length) {
        setOverwritePreview({ existing, changes, data })
        return
      }
      onSubmit(data, photoChange, {
        updateRecipient: true,
        existingId: existing?.id || null,
      })
      return
    }
    onSubmit(data, photoChange)
  }

  return (
    <Sheet open={open} title={isNew ? 'Penerima baru' : 'Ubah data penerima'} onClose={requestClose}>
      <form className="form" onSubmit={handleSubmit}>
        {isNew ? (
          <p className="field-hint">
            Simpan data dan pin penerima tanpa membuat paket. Paket bisa
            ditambah nanti lewat Tambah paket manual, Foto resi, atau
            Masukkan ke daftar antar hari ini.
          </p>
        ) : null}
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
            Titik baru tersimpan setelah menekan Simpan. Pin wajib diatur. Lokasi
            ini otomatis dipakai saat penerima dipilih untuk antar.
          </small>
        </div>

{!isNew ? (
          <p className="field-hint">
            Perubahan berlaku untuk pesanan baru. Paket lama tetap menyimpan
            data saat pesanan dibuat.
          </p>
        ) : null}

        {error ? <p className="form-error">{error}</p> : null}

        <div className="form-actions sticky-actions">
          <button type="button" className="btn btn--ghost" onClick={requestClose}>
            Batal
          </button>
          <button type="submit" className="btn btn--accent">
            <Icon name="check" size={17} strokeWidth={2.4} />
            {isNew ? 'Simpan penerima' : 'Simpan perubahan'}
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
      <ConfirmDialog
        open={Boolean(overwritePreview)}
        title="Penerima ini sudah tersimpan"
        message={
          overwritePreview
            ? `Data ini cocok dengan penerima "${overwritePreview.existing.name}". Buka data lama saja tidak mengubah apa pun. Field kosong tidak menimpa data lama dan foto ditambahkan, bukan mengganti galeri.`
            : ''
        }
        primaryLabel="Buka penerima lama saja"
        onPrimary={() => {
          const preview = overwritePreview
          setOverwritePreview(null)
          if (preview) {
            onSubmit(preview.data, photoChange, {
              updateRecipient: false,
              existingId: preview.existing.id,
            })
          }
        }}
        secondaryLabel="Perbarui penerima lama"
        onSecondary={() => {
          const preview = overwritePreview
          setOverwritePreview(null)
          if (preview) {
            onSubmit(preview.data, photoChange, {
              updateRecipient: true,
              existingId: preview.existing.id,
            })
          }
        }}
      >
        {overwritePreview ? (
          <ul className="change-list">
            {overwritePreview.changes.map((change) => (
              <li key={change.key}>
                <strong>{change.label}:</strong> {change.from} menjadi{' '}
                {change.to}
              </li>
            ))}
          </ul>
        ) : null}
      </ConfirmDialog>
    </Sheet>
  )
}
