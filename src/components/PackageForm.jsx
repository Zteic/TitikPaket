import { useState } from 'react'
import Sheet from './Sheet'
import Icon from './Icon'
import RecipientPhotoField from './RecipientPhotoField'
import FormWarnings from './FormWarnings'
import StatusPicker from './StatusPicker'
import QuantityInput from './QuantityInput'
import { formatCoordinate, formatRupiah } from '../lib/utils'
import { todayKey } from '../lib/schedule'

export default function PackageForm({
  open,
  mode,
  initial,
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
  const [photoChange, setPhotoChange] = useState(null)
  const [error, setError] = useState('')
  const isEdit = mode === 'edit'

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
      onSubmit(base, photoChange)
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
      onClose={onClose}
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
            <button type="button" className="link-btn" onClick={onMovePin}>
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
          <RecipientPhotoField onChange={setPhotoChange} />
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
            </div>
          </>
        ) : null}

        {error ? <p className="form-error">{error}</p> : null}

        <div className="form-actions">
          <button type="button" className="btn btn--ghost" onClick={onClose}>
            Batal
          </button>
          <button type="submit" className="btn btn--accent">
            <Icon name="check" size={17} strokeWidth={2.4} />
            {isEdit ? 'Simpan perubahan' : 'Simpan pin'}
          </button>
        </div>
      </form>
    </Sheet>
  )
}
