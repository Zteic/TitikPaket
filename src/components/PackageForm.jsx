import { useState } from 'react'
import Sheet from './Sheet'
import Icon from './Icon'
import RecipientPhotoField from './RecipientPhotoField'
import FormWarnings from './FormWarnings'
import StatusPicker from './StatusPicker'
import QuantityInput from './QuantityInput'
import { DiscardConfirm, ConfirmDialog } from './ConfirmDialog'
import { formatCoordinate, formatRupiah } from '../lib/utils'
import { todayKey } from '../lib/schedule'
import { recipientKey } from '../lib/recipient'
import { isDirty, recipientChanges } from '../lib/uxSafety'

export default function PackageForm({
  open,
  mode,
  initial,
  baseline,
  recipient,
  recipients = [],
  onClose,
  onSubmit,
  onMovePin,
}) {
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
  const [photoChange, setPhotoChange] = useState(initial?.photoChange || null)
  const [error, setError] = useState('')
  const [discardOpen, setDiscardOpen] = useState(false)
  const [overwritePreview, setOverwritePreview] = useState(null)
  const isEdit = mode === 'edit'

  const currentValues = {
    name,
    phone,
    address,
    note,
    status,
    deliveryDate,
    quantity,
    codAmount,
    lat: initial?.lat ?? null,
    lng: initial?.lng ?? null,
  }
  const baseSource = baseline || initial || {}
  const baselineValues = {
    name: baseSource.name || '',
    phone: baseSource.phone || '',
    address: baseSource.address || '',
    note: baseSource.note || '',
    status: baseSource.status || 'pending',
    deliveryDate: baseSource.deliveryDate || deliveryDate,
    quantity: baseSource.quantity || 1,
    codAmount: baseSource.codAmount ? String(baseSource.codAmount) : '',
    lat: baseSource.lat ?? null,
    lng: baseSource.lng ?? null,
  }
  const dirty = isDirty(baselineValues, currentValues) || Boolean(photoChange?.dirty)

  const requestClose = () => {
    if (dirty) setDiscardOpen(true)
    else onClose()
  }

  const draftValues = () => ({ ...currentValues, photoChange })

  const handleSubmit = (event) => {
    event.preventDefault()
    if (!name.trim()) {
      setError('Nama penerima wajib diisi.')
      return
    }
    if (!initial || !Number.isFinite(Number(initial.lat))) {
      setError('Lokasi pin belum ditentukan. Tap peta untuk memilih lokasi.')
      return
    }
    const base = {
      name: name.trim(),
      phone: phone.trim(),
      address: address.trim(),
      note: note.trim(),
      lat: Number(initial.lat),
      lng: Number(initial.lng),
    }
    if (!isEdit) {
      const existing = recipients.find(
        (item) => recipientKey(item) === recipientKey(base),
      )
      const changes = existing
        ? recipientChanges(existing, base, {
            photoAdditions: photoChange?.blobs?.length || 0,
          })
        : []
      if (existing && changes.length) {
        setOverwritePreview({ existing, changes, data: base })
        return
      }
      onSubmit(base, photoChange, { updateRecipient: true })
      return
    }
    if (!deliveryDate) {
      setError('Tanggal kirim wajib diisi.')
      return
    }
    onSubmit({
      ...base,
      status,
      deliveryDate,
      quantity,
      codAmount: codAmount ? Number(codAmount) : 0,
    })
  }

  return (
    <Sheet
      open={open}
      title={isEdit ? 'Ubah paket' : 'Tambah pin'}
      onClose={requestClose}
    >
      <form className="form" onSubmit={handleSubmit}>
        <div className="coords-chip">
          <Icon name="pin" size={16} />
          <span>
            {initial
              ? `${formatCoordinate(initial.lat)}, ${formatCoordinate(initial.lng)}`
              : 'Lokasi belum dipilih'}
          </span>
          {onMovePin ? (
            <button
              type="button"
              className="link-btn"
              onClick={() => onMovePin(draftValues())}
            >
              Ubah pin
            </button>
          ) : null}
        </div>

        {recipient ? (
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

        {!isEdit ? (
          <p className="field-hint">
            Pin disimpan ke data penerima. Paket tidak otomatis masuk daftar
            pengantaran.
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
          excludeId={recipient?.id || null}
          linkedRecipient={recipient}
          onUseExisting={
            isEdit
              ? null
              : (existing) => {
                  setName(existing.name || '')
                  setAddress(existing.address || '')
                  setNote(existing.note || '')
                }
          }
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
          <span>{isEdit ? 'Catatan paket' : 'Catatan penerima'}</span>
          <input
            type="text"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder={
              isEdit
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

        {isEdit ? (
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

            <div className="field">
              <span>Status pengantaran</span>
              <StatusPicker value={status} onChange={setStatus} />
              <span className="field-hint">
                Status di form tersimpan setelah menekan Simpan perubahan.
              </span>
            </div>
          </>
        ) : null}

        {error ? <p className="form-error">{error}</p> : null}

        <div className="form-actions">
          <button type="button" className="btn btn--ghost" onClick={requestClose}>
            Batal
          </button>
          <button type="submit" className="btn btn--accent">
            <Icon name="check" size={17} strokeWidth={2.4} />
            {isEdit ? 'Simpan perubahan' : 'Simpan pin'}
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
            ? `Pin ini cocok dengan penerima "${overwritePreview.existing.name}". Periksa perubahan sebelum data lama diperbarui. Field kosong tidak menimpa data lama.`
            : ''
        }
        primaryLabel="Tampilkan pin lama saja"
        onPrimary={() => {
          const preview = overwritePreview
          setOverwritePreview(null)
          if (preview) {
            onSubmit(preview.data, photoChange, { updateRecipient: false })
          }
        }}
        secondaryLabel="Perbarui penerima juga"
        onSecondary={() => {
          const preview = overwritePreview
          setOverwritePreview(null)
          if (preview) {
            onSubmit(preview.data, photoChange, { updateRecipient: true })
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
