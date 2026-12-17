import { useEffect, useRef, useState } from 'react'
import Sheet from './Sheet'
import Icon from './Icon'
import MapView from './MapView'
import FormWarnings from './FormWarnings'
import QuantityInput from './QuantityInput'
import { geocodeAddress, recognizePackageLabel } from '../lib/labelOcr'
import { formatScheduleDate, todayKey } from '../lib/schedule'
import { findDuplicateTracking } from '../lib/uxRilis2'
import { formatCoordinate, formatRupiah } from '../lib/utils'
import { DiscardConfirm, ConfirmDialog } from './ConfirmDialog'
import { recipientKey } from '../lib/recipient'
import { isDirty, recipientChanges } from '../lib/uxSafety'

const EMPTY_FORM = {
  name: '',
  phone: '',
  phoneHint: '',
  address: '',
  note: '',
  trackingNumber: '',
  codAmount: '',
  quantity: 1,
  deliveryDate: todayKey(),
}

export default function LabelScanSheet({
  open,
  recipients = [],
  packages = [],
  myPos,
  onClose,
  onSave,
  onViewPackage,
}) {
  const cameraRef = useRef(null)
  const galleryRef = useRef(null)
  const previewRef = useRef('')
  const [stage, setStage] = useState('pick')
  const [preview, setPreview] = useState('')
  const [progress, setProgress] = useState(null)
  const [rawText, setRawText] = useState('')
  const [form, setForm] = useState(EMPTY_FORM)
  const [ocrFields, setOcrFields] = useState(new Set())
  const [point, setPoint] = useState(null)
  const [pinConfirmed, setPinConfirmed] = useState(false)
  const [geoResults, setGeoResults] = useState([])
  const [geoBusy, setGeoBusy] = useState(false)
  const [existingId, setExistingId] = useState(null)
  const [error, setError] = useState('')
  const [discardOpen, setDiscardOpen] = useState(false)
  const [rescanOpen, setRescanOpen] = useState(false)
  const [overwritePreview, setOverwritePreview] = useState(null)
  const [savedInfo, setSavedInfo] = useState(null)
  const [ocrDownloaded, setOcrDownloaded] = useState(
    () =>
      typeof localStorage !== 'undefined' &&
      localStorage.getItem('titikpaket-ocr-downloaded') === '1',
  )

  useEffect(
    () => () => {
      if (previewRef.current) URL.revokeObjectURL(previewRef.current)
    },
    [],
  )

  if (!open) return null

  const setField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }))
    setOcrFields((prev) => {
      if (!prev.has(key)) return prev
      const next = new Set(prev)
      next.delete(key)
      return next
    })
    if (key === 'address') setPinConfirmed(false)
  }

  const dirty =
    stage === 'reading' ||
    (stage === 'review' &&
      (isDirty({ ...EMPTY_FORM, deliveryDate: form.deliveryDate }, form) ||
        Boolean(point) ||
        Boolean(preview)))

  const resetForNext = () => {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current)
    previewRef.current = ''
    setPreview('')
    setProgress(null)
    setRawText('')
    setForm({ ...EMPTY_FORM, deliveryDate: todayKey() })
    setOcrFields(new Set())
    setPoint(null)
    setPinConfirmed(false)
    setGeoResults([])
    setExistingId(null)
    setError('')
    setSavedInfo(null)
    setStage('pick')
  }

  const handleFile = async (file) => {
    if (!file) return
    setError('')
    setStage('reading')
    setProgress({ status: 'menyiapkan mesin OCR', progress: null })
    if (previewRef.current) URL.revokeObjectURL(previewRef.current)
    const url = URL.createObjectURL(file)
    previewRef.current = url
    setPreview(url)
    try {
      const parsed = await recognizePackageLabel(file, setProgress)
      const filled = new Set()
      const next = { ...EMPTY_FORM, deliveryDate: todayKey() }
      ;['name', 'phone', 'phoneHint', 'address', 'trackingNumber'].forEach((key) => {
        if (parsed[key]) {
          next[key] = parsed[key]
          filled.add(key)
        }
      })
      if (parsed.codAmount > 0) {
        next.codAmount = String(parsed.codAmount)
        filled.add('codAmount')
      }
      if (parsed.weight) next.note = `Berat ${parsed.weight}`
      setForm(next)
      setOcrFields(filled)
      setRawText(parsed.rawText || '')
      setPoint(null)
      setPinConfirmed(false)
      setGeoResults([])
      setExistingId(null)
      localStorage.setItem('titikpaket-ocr-downloaded', '1')
      setOcrDownloaded(true)
      setStage('review')
    } catch (err) {
      setError(err.message || 'Foto resi gagal dibaca.')
      setForm({ ...EMPTY_FORM, deliveryDate: todayKey() })
      setStage('review')
    }
  }

  const handleGeocode = async () => {
    setGeoBusy(true)
    setError('')
    try {
      const results = await geocodeAddress(form.address)
      setGeoResults(results)
      if (!results.length) {
        setError('Alamat tidak ditemukan. Tap peta untuk menentukan pin manual.')
      }
    } catch (err) {
      setError(err.message || 'Pencarian alamat gagal.')
    } finally {
      setGeoBusy(false)
    }
  }

  const choosePoint = (nextPoint) => {
    setPoint(nextPoint)
    setPinConfirmed(false)
  }

  const applyExisting = (existing) => {
    setExistingId(existing.id)
    setForm((prev) => ({
      ...prev,
      name: existing.name || prev.name,
      phone: existing.phone || prev.phone,
      address: existing.address || prev.address,
    }))
    choosePoint({ lat: existing.lat, lng: existing.lng })
  }

  const handleSave = (event) => {
    event.preventDefault()
    if (!form.name.trim()) {
      setError('Nama penerima wajib diperiksa dan diisi.')
      return
    }
    if (!point) {
      setError('Titik pin belum ditentukan. Cari dari alamat atau tap peta.')
      return
    }
    if (!pinConfirmed) {
      setError('Periksa titik pin di peta lalu centang konfirmasi pin.')
      return
    }
    const data = {
      existingId,
      name: form.name.trim(),
      phone: form.phone.trim(),
      address: form.address.trim(),
      note: form.note.trim(),
      trackingNumber: form.trackingNumber.trim(),
      codAmount: form.codAmount ? Number(form.codAmount) : 0,
      quantity: form.quantity,
      deliveryDate: form.deliveryDate || todayKey(),
      lat: point.lat,
      lng: point.lng,
    }
    const existing =
      recipients.find((item) => item.id === existingId) ||
      recipients.find((item) => recipientKey(item) === recipientKey(data))
    const changes = existing ? recipientChanges(existing, data) : []
    if (existing && changes.length) {
      setOverwritePreview({ existing, changes, data })
      return
    }
    finishSave(data, true)
  }

  const finishSave = (data, updateRecipient) => {
    const saved = onSave?.(data, { updateRecipient })
    if (saved === false) return
    setSavedInfo({ ...data, packageId: saved?.id || null })
    setStage('saved')
  }

  const duplicateTracking = findDuplicateTracking(packages, form.trackingNumber)

  const ocrMark = (key) =>
    ocrFields.has(key) ? <span className="ocr-mark">dari foto</span> : null

  const handleClose = () => {
    resetForNext()
    onClose()
  }

  const requestClose = () => {
    if (dirty) setDiscardOpen(true)
    else handleClose()
  }

  return (
    <Sheet open={open} title="Foto resi" onClose={requestClose}>
      <div className="label-scan">
        <p className="field-hint">
          Foto dibaca di perangkat ini dan tidak dikirim ke server. Hasil
          bacaan hanya usulan, periksa dan koreksi dulu sebelum disimpan.
          Pemakaian pertama butuh internet untuk mengunduh mesin OCR dan
          data bahasa.
        </p>

        {stage === 'pick' ? (
          <div className="label-pick">
            {!ocrDownloaded ? (
              <p className="field-hint">
                Pemakaian pertama: mesin pembaca teks sekitar 8 MB diunduh
                sekali lalu tersimpan di perangkat. Pemakaian berikutnya
                memakai cache dan tidak mengunduh ulang selama data situs
                tidak dibersihkan. Foto resi diperkecil sebelum dibaca dan
                tidak disimpan permanen.
              </p>
            ) : null}
            <button
              type="button"
              className="btn btn--accent btn--block"
              onClick={() => cameraRef.current?.click()}
            >
              <Icon name="camera" size={18} />
              Foto resi dengan kamera
            </button>
            <button
              type="button"
              className="btn btn--ghost btn--block"
              onClick={() => galleryRef.current?.click()}
            >
              <Icon name="image" size={18} />
              Pilih foto dari galeri
            </button>
<button
              type="button"
              className="btn btn--dark btn--block"
              onClick={() => {
                setForm({ ...EMPTY_FORM, deliveryDate: todayKey() })
                setOcrFields(new Set())
                setPoint(null)
                setPinConfirmed(false)
                setExistingId(null)
                setError('')
                setStage('review')
              }}
            >
              <Icon name="edit" size={18} />
              Isi manual tanpa foto
            </button>
            <p className="field-hint">
              Arahkan kamera lurus ke label, pastikan nama penerima, alamat,
              dan nomor resi terbaca. Nomor tersamar pada label tidak akan
              diisi sebagai nomor HP. Tanpa foto, isi form yang sama secara
              manual dan tentukan pinnya.
            </p>
          </div>
        ) : null}

        {stage === 'reading' ? (
          <div className="label-reading" role="status">
            {preview ? (
              <img className="label-preview" src={preview} alt="Foto resi yang sedang dibaca" />
            ) : null}
            <p>
              Membaca label
              {progress?.progress !== null && progress?.progress !== undefined
                ? ` ${Math.round(progress.progress * 100)}%`
                : '...'}
            </p>
            <div className="label-progress" aria-hidden="true">
              <span
                style={{
                  width: `${Math.round((progress?.progress || 0.08) * 100)}%`,
                }}
              />
            </div>
            <small>{progress?.status || 'menyiapkan'}</small>
          </div>
        ) : null}

        {stage === 'review' ? (
          <form className="form" onSubmit={handleSave}>
{preview ? (
              <img className="label-preview" src={preview} alt="Foto resi" />
            ) : (
              <p className="field-hint">
                Isi manual tanpa foto. Pin wajib ditentukan dan dikonfirmasi
                sebelum simpan.
              </p>
            )}

            <label className="field">
              <span>Penerima</span>
              <select
                value={existingId || ''}
                onChange={(event) => {
                  const existing = recipients.find(
                    (item) => item.id === event.target.value,
                  )
                  if (existing) applyExisting(existing)
                  else setExistingId(null)
                }}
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
                Pilih penerima lama untuk memakai data dan pinnya. Pin tetap
                wajib diperiksa dan dikonfirmasi.
              </span>
            </label>

            <label className="field">
              <span>Nama penerima * {ocrMark('name')}</span>
              <input
                type="text"
                value={form.name}
                onChange={(event) => setField('name', event.target.value)}
                placeholder="cth. Budi Santoso"
                autoComplete="name"
              />
            </label>

            <FormWarnings
              recipients={recipients}
              phone={form.phone}
              excludeId={existingId}
              onUseExisting={applyExisting}
            />

            <label className="field">
              <span>No. telepon penerima {ocrMark('phone')}</span>
              <input
                type="tel"
                value={form.phone}
                onChange={(event) => setField('phone', event.target.value)}
                placeholder="cth. 0812 3456 7890"
                inputMode="tel"
                autoComplete="tel"
              />
              {form.phoneHint && !form.phone ? (
                <span className="field-hint">
                  Nomor di label tersamar, berakhir {form.phoneHint}. Isi
                  nomor lengkap manual bila kurir mengetahuinya.
                </span>
              ) : null}
            </label>

            <label className="field">
              <span>Alamat penerima {ocrMark('address')}</span>
              <textarea
                value={form.address}
                onChange={(event) => setField('address', event.target.value)}
                placeholder="Alamat dari label, periksa lagi"
                rows={3}
              />
            </label>

            <div className="field-row">
              <label className="field">
                <span>No. resi {ocrMark('trackingNumber')}</span>
                <input
                  type="text"
                  value={form.trackingNumber}
                  onChange={(event) =>
                    setField('trackingNumber', event.target.value)
                  }
                  placeholder="cth. JP4429306655"
                  autoComplete="off"
                />
                {duplicateTracking ? (
                  <span className="field-hint duplicate-warning" role="alert">
                    Nomor resi ini sudah dipakai paket {duplicateTracking.name}{' '}
                    ({formatScheduleDate(duplicateTracking.deliveryDate)}).
                    Periksa agar paket dan COD tidak dobel.
                  </span>
                ) : null}
              </label>
              <label className="field">
                <span>Nominal COD (Rp) {ocrMark('codAmount')}</span>
                <input
                  type="text"
                  value={
                    form.codAmount
                      ? Number(form.codAmount).toLocaleString('id-ID')
                      : ''
                  }
                  onChange={(event) =>
                    setField(
                      'codAmount',
                      event.target.value.replace(/\D/g, '').slice(0, 9),
                    )
                  }
                  placeholder="cth. 29.910"
                  inputMode="numeric"
                  autoComplete="off"
                />
                {form.codAmount ? (
                  <span className="field-hint">
                    Tagih {formatRupiah(Number(form.codAmount))} saat diterima.
                  </span>
                ) : null}
              </label>
            </div>

            <div className="field-row">
              <label className="field">
                <span>Tanggal kirim</span>
                <input
                  type="date"
                  value={form.deliveryDate}
                  onChange={(event) =>
                    setField('deliveryDate', event.target.value)
                  }
                />
              </label>
              <div className="field">
                <span>Jumlah paket</span>
                <QuantityInput
                  value={form.quantity}
                  onChange={(value) => setField('quantity', value)}
                />
              </div>
            </div>

            <label className="field">
              <span>Catatan paket</span>
              <input
                type="text"
                value={form.note}
                onChange={(event) => setField('note', event.target.value)}
                placeholder="cth. fragile, titip satpam"
              />
            </label>

            <div className="field">
              <span>Titik pin penerima *</span>
              <p className="field-hint">
                Alamat teks hanya memberi usulan titik. Geser pin atau tap
                peta, lalu konfirmasi titiknya sebelum simpan.
              </p>
              <small className="field-hint">
                Sebelum mencari: tombol ini mengirim teks alamat ke
                OpenStreetMap untuk usulan titik. Foto resi tetap hanya
                dibaca di perangkat ini dan tidak dikirim.
              </small>
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={handleGeocode}
                disabled={geoBusy || form.address.trim().length < 4}
              >
                <Icon name="search" size={16} />
                {geoBusy ? 'Mencari titik...' : 'Cari titik dari alamat'}
              </button>
              {geoResults.length ? (
                <div className="label-geo-results">
                  {geoResults.map((result, index) => (
                    <button
                      key={`${result.lat}-${result.lng}-${index}`}
                      type="button"
                      className={`label-geo-result ${
                        point?.lat === result.lat && point?.lng === result.lng
                          ? 'is-active'
                          : ''
                      }`}
                      onClick={() => choosePoint(result)}
                    >
                      <Icon name="pin" size={15} />
                      <span>{result.label}</span>
                    </button>
                  ))}
                  <small className="field-hint">
                    Usulan titik dari OpenStreetMap. Periksa lagi di peta.
                  </small>
                </div>
              ) : null}
              <div className="label-map">
                <MapView
                  packages={
                    point
                      ? [{ id: 'label-draft', lat: point.lat, lng: point.lng, status: 'pending' }]
                      : []
                  }
                  selectedId="label-draft"
                  draftPoint={point}
                  onMapClick={choosePoint}
                  onDraftMove={choosePoint}
                  myPos={myPos}
                  focus={
                    point
                      ? { lat: point.lat, lng: point.lng, zoom: 16, ts: `${point.lat},${point.lng}` }
                      : myPos
                        ? { lat: myPos.lat, lng: myPos.lng, zoom: 14, ts: 'mypos' }
                        : null
                  }
                  autoFit={false}
                />
              </div>
              <div className="coords-chip">
                <Icon name="pin" size={16} />
                <span>
                  {point
                    ? `${formatCoordinate(point.lat)}, ${formatCoordinate(point.lng)}`
                    : 'Belum ada titik, tap peta untuk menentukan'}
                </span>
              </div>
              <label className="label-confirm">
                <input
                  type="checkbox"
                  checked={pinConfirmed}
                  disabled={!point}
                  onChange={(event) => setPinConfirmed(event.target.checked)}
                />
                <span>Titik pin sudah saya periksa di peta</span>
              </label>
            </div>

            {rawText ? (
              <details className="label-raw">
                <summary>Lihat teks hasil bacaan foto</summary>
                <pre>{rawText}</pre>
              </details>
            ) : null}

            {error ? <p className="form-error">{error}</p> : null}

            <div className="form-actions">
              <button
                type="button"
                className="btn btn--ghost"
                onClick={() => (dirty ? setRescanOpen(true) : resetForNext())}
              >
                Foto ulang
              </button>
              <button type="submit" className="btn btn--accent">
                <Icon name="check" size={17} strokeWidth={2.4} />
                Simpan paket
              </button>
            </div>
          </form>
        ) : null}

        {stage === 'saved' ? (
          <div className="label-saved">
            <p>
              Paket tersimpan untuk{' '}
              <strong>{savedInfo?.name || form.name}</strong>, jadwal{' '}
              <strong>
                {formatScheduleDate(savedInfo?.deliveryDate || form.deliveryDate)}
              </strong>
              {savedInfo?.quantity ? `, ${savedInfo.quantity} paket` : ''}
              {savedInfo?.codAmount > 0
                ? `, COD ${formatRupiah(savedInfo.codAmount)}`
                : ', tanpa COD'}
              {savedInfo?.trackingNumber
                ? `, resi ${savedInfo.trackingNumber}`
                : ''}
              .
            </p>
            {savedInfo?.packageId && onViewPackage ? (
              <button
                type="button"
                className="btn btn--dark btn--block"
                onClick={() => {
                  const id = savedInfo.packageId
                  handleClose()
                  onViewPackage(id)
                }}
              >
                <Icon name="package" size={18} />
                Lihat paket
              </button>
            ) : null}
            <button
              type="button"
              className="btn btn--accent btn--block"
              onClick={() => {
                resetForNext()
                window.setTimeout(() => cameraRef.current?.click(), 50)
              }}
            >
              <Icon name="camera" size={18} />
              Foto resi berikutnya
            </button>
            <button
              type="button"
              className="btn btn--ghost btn--block"
              onClick={handleClose}
            >
              Selesai
            </button>
          </div>
        ) : null}

        {error && stage !== 'review' ? <p className="form-error">{error}</p> : null}

        <input
          ref={cameraRef}
          type="file"
          accept="image/*"
          capture="environment"
          hidden
          onChange={(event) => {
            handleFile(event.target.files?.[0])
            event.target.value = ''
          }}
        />
        <input
          ref={galleryRef}
          type="file"
          accept="image/*"
          hidden
          onChange={(event) => {
            handleFile(event.target.files?.[0])
            event.target.value = ''
          }}
        />
      </div>
      <DiscardConfirm
        open={discardOpen}
        onStay={() => setDiscardOpen(false)}
        onDiscard={() => {
          setDiscardOpen(false)
          handleClose()
        }}
      />
      <ConfirmDialog
        open={rescanOpen}
        title="Foto ulang dan buang koreksi?"
        message="Hasil bacaan dan koreksi form ini belum tersimpan dan akan dibuang."
        primaryLabel="Tetap di form"
        onPrimary={() => setRescanOpen(false)}
        secondaryLabel="Buang dan foto ulang"
        onSecondary={() => {
          setRescanOpen(false)
          resetForNext()
        }}
        secondaryDanger
      />
      <ConfirmDialog
        open={Boolean(overwritePreview)}
        title="Penerima ini sudah tersimpan"
        message={
          overwritePreview
            ? `Paket ini cocok dengan penerima "${overwritePreview.existing.name}". Simpan paket saja tidak mengubah data penerima lama. Field kosong tidak menimpa data lama dan galeri foto tidak berubah.`
            : ''
        }
        primaryLabel="Simpan paket saja"
        onPrimary={() => {
          const preview = overwritePreview
          setOverwritePreview(null)
          if (preview) finishSave(preview.data, false)
        }}
        secondaryLabel="Perbarui penerima juga"
        onSecondary={() => {
          const preview = overwritePreview
          setOverwritePreview(null)
          if (preview) finishSave(preview.data, true)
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
