import { useState } from 'react'
import Sheet from './Sheet'
import Icon from './Icon'
import RecipientPhotoField from './RecipientPhotoField'
import FormWarnings from './FormWarnings'
import StatusPicker from './StatusPicker'
import QuantityInput from './QuantityInput'
import { DiscardConfirm, ConfirmDialog } from './ConfirmDialog'
import { usePackages } from '../context/packagesContext'
import { useToast } from '../context/toastContext'
import { formatCoordinate, formatRupiah } from '../lib/utils'
import { formatScheduleDate, todayKey } from '../lib/schedule'
import { recipientKey } from '../lib/recipient'
import { isDirty, recipientChanges } from '../lib/uxSafety'
import { findDuplicateTracking, gpsErrorMessage } from '../lib/uxRilis2'

// Tiga mode form yang sama:
// - add: Tambah pin dari peta, hanya menyimpan data penerima.
// - manual: Tambah paket manual tanpa foto, penerima lama bisa dipilih
//   atau penerima baru dibuat, pin wajib ditentukan.
// - edit: Ubah paket yang sudah ada, termasuk nomor resi.
export default function PackageForm({
  open,
  mode,
  initial,
  baseline,
  recipient,
  recipients = [],
  packages = [],
  onClose,
  onSubmit,
  onMovePin,
}) {
  const { locate, locating } = usePackages()
  const { notify } = useToast()
  const [name, setName] = useState(initial?.name || '')
  const [phone, setPhone] = useState(initial?.phone || '')
  const [address, setAddress] = useState(initial?.address || '')
  const [note, setNote] = useState(initial?.note || '')
  const [status, setStatus] = useState(initial?.status || 'pending')
  const [deliveryDate, setDeliveryDate] = useState(initial?.deliveryDate || todayKey())
  const [quantity, setQuantity] = useState(initial?.quantity || 1)
  const [codAmount, setCodAmount] = useState(
    initial?.codAmount ? String(initial.codAmount) : '',
  )
  const [trackingNumber, setTrackingNumber] = useState(initial?.trackingNumber || '')
  const [existingId, setExistingId] = useState(initial?.recipientId || '')
  const [lat, setLat] = useState(
    Number.isFinite(Number(initial?.lat)) && initial?.lat !== null && initial?.lat !== undefined
      ? Number(initial.lat)
      : null,
  )
  const [lng, setLng] = useState(
    Number.isFinite(Number(initial?.lng)) && initial?.lng !== null && initial?.lng !== undefined
      ? Number(initial.lng)
      : null,
  )
  const [photoChange, setPhotoChange] = useState(initial?.photoChange || null)
  const [error, setError] = useState('')
  const [discardOpen, setDiscardOpen] = useState(false)
  const [overwritePreview, setOverwritePreview] = useState(null)
  const isEdit = mode === 'edit'
  const isManual = mode === 'manual'
  const hasPin = Number.isFinite(lat) && Number.isFinite(lng)
  const duplicateTracking = findDuplicateTracking(
    packages,
    trackingNumber,
    isEdit ? initial?.id : null,
  )

  const currentValues = {
    name,
    phone,
    address,
    note,
    status,
    deliveryDate,
    quantity,
    codAmount,
    trackingNumber,
    existingId,
    lat,
    lng,
  }
  const baseSource = baseline || initial || {}
  const baselineValues = {
    name: baseSource.name || '',
    phone: baseSource.phone || '',
    address: baseSource.address || '',
    note: baseSource.note || '',
    status: baseSource.status || 'pending',
    deliveryDate: baseSource.deliveryDate || todayKey(),
    quantity: baseSource.quantity || 1,
    codAmount: baseSource.codAmount ? String(baseSource.codAmount) : '',
    trackingNumber: baseSource.trackingNumber || '',
    existingId: baseSource.recipientId || '',
    lat:
      baseSource.lat === null || baseSource.lat === undefined
        ? null
        : Number(baseSource.lat),
    lng:
      baseSource.lng === null || baseSource.lng === undefined
        ? null
        : Number(baseSource.lng),
  }
  const dirty = isDirty(baselineValues, currentValues) || Boolean(photoChange?.dirty)

  const requestClose = () => {
    if (dirty) setDiscardOpen(true)
    else onClose()
  }

  const draftValues = () => ({ ...currentValues, recipientId: existingId || null, photoChange })

  const chooseExisting = (existing) => {
    if (!existing) {
      setExistingId('')
      return
    }
    setExistingId(existing.id)
    setName(existing.name || '')
    setPhone(existing.phone || '')
    setAddress(existing.address || '')
    if (isManual) {
      setLat(Number(existing.lat))
      setLng(Number(existing.lng))
    }
  }

  const handleUseMyLocation = async () => {
    try {
      const point = await locate()
      setLat(point.lat)
      setLng(point.lng)
      notify('Titik GPS dipilih sebagai pin, tersimpan setelah menekan Simpan.')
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
    if (!hasPin) {
      setError(
        'Pin wajib ditentukan sebelum simpan. Pilih penerima lama, pilih pin di peta, atau gunakan lokasi saya.',
      )
      return
    }
    if ((isEdit || isManual) && !deliveryDate) {
      setError('Tanggal kirim wajib diisi.')
      return
    }
    const base = {
      name: name.trim(),
      phone: phone.trim(),
      address: address.trim(),
      note: note.trim(),
      lat,
      lng,
    }
    const packageData = {
      ...base,
      status: isManual ? 'pending' : status,
      deliveryDate,
      quantity,
      codAmount: codAmount ? Number(codAmount) : 0,
      trackingNumber: trackingNumber.trim(),
    }
    if (isEdit) {
      onSubmit(packageData)
      return
    }
    const existing =
      recipients.find((item) => item.id === existingId) ||
      recipients.find((item) => recipientKey(item) === recipientKey(base))
    // Catatan pada paket manual adalah catatan paket, bukan catatan
    // penerima, jadi tidak ikut menimpa data penerima lama.
    const recipientIncoming = isManual
      ? { ...base, note: existing?.note || '' }
      : base
    const changes = existing
      ? recipientChanges(existing, recipientIncoming, {
          photoAdditions: photoChange?.blobs?.length || 0,
        })
      : []
    const data = isManual ? packageData : base
    if (existing && changes.length) {
      setOverwritePreview({ existing, changes, data })
      return
    }
    onSubmit(data, photoChange, {
      updateRecipient: true,
      existingId: existing?.id || null,
    })
  }

  return (
    <Sheet
      open={open}
      title={isEdit ? 'Ubah paket' : isManual ? 'Tambah paket manual' : 'Tambah pin'}
      onClose={requestClose}
    >
      <form className="form" onSubmit={handleSubmit}>
        <div className="coords-chip">
          <Icon name="pin" size={16} />
          <span>
            {hasPin
              ? `Pin sudah ditentukan (${formatCoordinate(lat)}, ${formatCoordinate(lng)})`
              : 'Pin wajib ditentukan sebelum simpan'}
          </span>
          {onMovePin ? (
            <button
              type="button"
              className="link-btn"
              onClick={() => onMovePin(draftValues())}
            >
              {hasPin ? 'Ubah pin' : 'Pilih pin di peta'}
            </button>
          ) : null}
        </div>
        {!hasPin ? (
          <div className="btn-row">
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={handleUseMyLocation}
              disabled={locating}
            >
              <Icon name="locate" size={16} />
              {locating ? 'Mengambil lokasi...' : 'Gunakan lokasi saya sebagai pin'}
            </button>
          </div>
        ) : null}

        {recipient && isEdit ? (
          <div className="linked-chip">
            <Icon name="users" size={16} />
            <span>Penerima: {recipient.name}</span>
          </div>
        ) : null}

        {isEdit && recipient ? (
          <p className="field-hint">
            Perubahan di sini hanya mengubah paket ini, bukan data penerima.
          </p>
        ) : null}

        {mode === 'add' ? (
          <p className="field-hint">
            Pin disimpan ke data penerima. Paket tidak otomatis masuk daftar
            pengantaran. Untuk membuat paket, gunakan Tambah paket manual di
            tab Paket.
          </p>
        ) : null}

        {isManual ? (
          <>
            <p className="field-hint">
              Isi manual tanpa foto. Paket langsung masuk daftar pengantaran
              pada tanggal kirim yang dipilih.
            </p>
            <label className="field">
              <span>Penerima</span>
              <select
                value={existingId}
                onChange={(event) =>
                  chooseExisting(
                    recipients.find((item) => item.id === event.target.value) || null,
                  )
                }
              >
                <option value="">Penerima baru</option>
                {recipients.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                    {item.phone ? ` (${item.phone})` : ''}
                    {item.archivedAt ? ' (arsip)' : ''}
                  </option>
                ))}
              </select>
              <span className="field-hint">
                Pilih penerima lama untuk memakai data dan pinnya, atau
                biarkan Penerima baru lalu isi dan tentukan pinnya.
              </span>
            </label>
          </>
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
          excludeId={existingId || recipient?.id || null}
          linkedRecipient={recipient}
          onUseExisting={isEdit ? null : chooseExisting}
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
          <span>{isEdit || isManual ? 'Catatan paket' : 'Catatan penerima'}</span>
          <input
            type="text"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder={
              isEdit || isManual
                ? 'cth. fragile, jangan dibanting'
                : 'cth. langganan bulanan, rumah kos'
            }
          />
        </label>

        {!isEdit ? (
          <RecipientPhotoField
            initialBlobs={initial?.photoChange?.blobs || null}
            onChange={(change) =>
              setPhotoChange((prev) => ({
                ...change,
                dirty: change.dirty || Boolean(prev?.dirty),
              }))
            }
          />
        ) : null}

        {isEdit || isManual ? (
          <>
            <div className="field-row">
              <label className="field">
                <span>Tanggal kirim</span>
                <input
                  type="date"
                  value={deliveryDate}
                  onChange={(event) => setDeliveryDate(event.target.value)}
                />
              </label>
              <div className="field">
                <span>Jumlah paket</span>
                <QuantityInput value={quantity} onChange={setQuantity} />
              </div>
            </div>

            <label className="field">
              <span>No. resi</span>
              <input
                type="text"
                value={trackingNumber}
                onChange={(event) => setTrackingNumber(event.target.value)}
                placeholder="cth. JP4429306655"
                autoComplete="off"
              />
              {duplicateTracking ? (
                <span className="field-hint duplicate-warning" role="alert">
                  Nomor resi ini sudah dipakai paket {duplicateTracking.name}{' '}
                  ({formatScheduleDate(duplicateTracking.deliveryDate)}).
                  Periksa agar paket tidak dobel.
                </span>
              ) : null}
            </label>

            <label className="field">
              <span>Nominal COD (Rp)</span>
              <input
                type="text"
                value={codAmount ? Number(codAmount).toLocaleString('id-ID') : ''}
                onChange={(event) =>
                  setCodAmount(event.target.value.replace(/\D/g, '').slice(0, 9))
                }
                placeholder="cth. 85.000"
                inputMode="numeric"
                autoComplete="off"
                aria-describedby="cod-hint"
              />
              <span className="field-hint" id="cod-hint">
                {codAmount
                  ? `Tagih ${formatRupiah(Number(codAmount))} saat paket diterima.`
                  : 'Kosongkan bila bukan COD. Total COD hari ini muncul di daftar paket.'}
              </span>
            </label>

            {isEdit ? (
              <div className="field">
                <span>Status pengantaran</span>
                <StatusPicker value={status} onChange={setStatus} />
                <span className="field-hint">
                  Status di form tersimpan setelah menekan Simpan perubahan.
                </span>
              </div>
            ) : null}
          </>
        ) : null}

        {error ? <p className="form-error">{error}</p> : null}

        <div className="form-actions sticky-actions">
          <button type="button" className="btn btn--ghost" onClick={requestClose}>
            Batal
          </button>
          <button type="submit" className="btn btn--accent">
            <Icon name="check" size={17} strokeWidth={2.4} />
            {isEdit ? 'Simpan perubahan' : isManual ? 'Simpan paket' : 'Simpan pin'}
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
            ? isManual
              ? `Paket ini cocok dengan penerima "${overwritePreview.existing.name}". Simpan paket saja tidak mengubah data penerima lama. Field kosong tidak menimpa data lama dan galeri foto tidak diganti.`
              : `Pin ini cocok dengan penerima "${overwritePreview.existing.name}". Periksa perubahan sebelum data lama diperbarui. Field kosong tidak menimpa data lama.`
            : ''
        }
        primaryLabel={isManual ? 'Simpan paket saja' : 'Tampilkan pin lama saja'}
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
        secondaryLabel="Perbarui penerima juga"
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
