import { useState } from 'react'
import Sheet from './Sheet'
import Icon from './Icon'
import ProofPhotoButton from './ProofPhotoButton'
import StatusBadge from './StatusBadge'
import StatusPicker from './StatusPicker'
import { FAILURE_REASONS } from '../lib/constants'
import { distanceMeters, formatDistance, googleMapsNavigateUrl, isActiveDelivery } from '../lib/geo'
import { formatScheduleDate, tomorrowKey } from '../lib/schedule'
import { attemptLabel } from '../lib/attempts'
import {
  createDetailDraft,
  detailSaveAction,
  isDetailDraftDirty,
} from '../lib/detailDraft'
import { usePackages } from '../context/packagesContext'
import { useToast } from '../context/toastContext'
import { telLink, waLink, formatDate, formatRupiah } from '../lib/utils'

export default function DetailSheet({
  pkg,
  recipient,
  open,
  onClose,
  onEdit,
  onDelete,
  onShowOnMap,
  onUpdate,
  onOpenRecipient,
  onOpenRoute,
  onStartNavigation,
  myPos,
}) {
  const { reschedulePackage } = usePackages()
  const { notify } = useToast()
  const [rescheduleDate, setRescheduleDate] = useState(tomorrowKey())
  // Draft perubahan detail paket: ketukan status/alasan/jadwal ulang hanya
  // memilih sementara. Data dan riwayat percobaan baru berubah sekali saat
  // tombol Simpan ditekan. Komponen diberi key per paket di App, jadi
  // menutup lalu membuka sheet membuang draft dan mulai dari data tersimpan.
  const [draftStatus, setDraftStatus] = useState(
    () => createDetailDraft(pkg).status,
  )
  const [draftFailureReason, setDraftFailureReason] = useState(
    () => createDetailDraft(pkg).failureReason,
  )
  const [draftReschedule, setDraftReschedule] = useState(null)


  if (!pkg) return null
  const distance = myPos ? distanceMeters(myPos, pkg) : null
  const active = isActiveDelivery(pkg)
  const linked = Boolean(recipient)
  const wa = linked ? null : waLink(pkg.phone)
  const tel = linked ? null : telLink(pkg.phone)
  const draft = {
    status: draftStatus,
    failureReason: draftFailureReason,
    rescheduleDate: draftReschedule,
  }
  const dirty = isDetailDraftDirty(pkg, draft)

  const pickStatus = (status) => {
    setDraftStatus(status)
    if (status !== 'failed') setDraftReschedule(null)
  }

  const saveChanges = () => {
    const action = detailSaveAction(pkg, draft)
    if (!action) return
    if (action.type === 'reschedule') {
      if (reschedulePackage(pkg.id, action.date)) {
        notify(
          action.date === tomorrowKey()
            ? `${pkg.name} dijadwalkan ulang besok.`
            : `${pkg.name} dijadwalkan ulang ${formatScheduleDate(action.date)}.`,
        )
        onClose()
      }
      return
    }
    onUpdate?.(pkg.id, action.patch)
    notify('Perubahan tersimpan.')
  }

  return (
    <Sheet open={open} title="Detail paket" onClose={onClose}>
      <div className="detail">
        <div className="detail-head">
          <div>
            <h3>{pkg.name}</h3>
            <p className="detail-sub">
              {pkg.phone || 'Tanpa nomor telepon'}
              {distance !== null ? ` • ${formatDistance(distance)} dari lokasi Anda` : ''}
            </p>
          </div>
          <StatusBadge status={pkg.status} short />
        </div>

        {pkg.address ? (
          <div className="detail-row">
            <Icon name="map" size={17} />
            <p>{pkg.address}</p>
          </div>
        ) : null}

        <div className="detail-row">
          <Icon name="calendar" size={17} />
          <p>
            Jadwal kirim <strong>{formatScheduleDate(pkg.deliveryDate)}</strong>
          </p>
        </div>

        <div className="detail-row">
          <Icon name="package" size={17} />
          <p>{pkg.quantity} paket</p>
        </div>

        {pkg.trackingNumber ? (
          <div className="detail-row">
            <Icon name="package" size={17} />
            <p>
              No. resi <strong>{pkg.trackingNumber}</strong>
            </p>
          </div>
        ) : null}

        {pkg.codAmount > 0 ? (
          <div className="detail-row detail-row--cod">
            <Icon name="wallet" size={17} />
            <p>
              COD <strong>{formatRupiah(pkg.codAmount)}</strong>
              {pkg.status === 'delivered'
                ? ', sudah terkumpul'
                : active
                  ? ', tagih saat paket diterima'
                  : ', tidak terkumpul'}
            </p>
          </div>
        ) : null}

        {pkg.note ? (
          <div className="detail-row">
            <Icon name="message" size={17} />
            <p>{pkg.note}</p>
          </div>
        ) : null}

        {recipient ? (
          <div className="detail-row">
            <Icon name="users" size={17} />
            <p>
              {recipient.name}
              {onOpenRecipient ? (
                <button
                  type="button"
                  className="link-btn detail-link"
                  onClick={() => onOpenRecipient(recipient.id)}
                >
                  Lihat data penerima
                </button>
              ) : null}
            </p>
          </div>
        ) : null}

        <div className="detail-row">
          <Icon name="pin" size={17} />
          <p className="mono">
            {pkg.lat.toFixed(6)}, {pkg.lng.toFixed(6)}
          </p>
        </div>

        <div className="detail-row">
          <Icon name="clock" size={17} />
          <p>Diperbarui {formatDate(pkg.updatedAt)}</p>
        </div>

        <div className="divider" />

        <span className="field-label">Status pengantaran</span>
        <StatusPicker value={draftStatus} onChange={pickStatus} />
        <p className="field-hint detail-save-hint" role="status">
          {dirty
            ? 'Perubahan belum tersimpan. Tekan Simpan untuk menerapkan.'
            : 'Ketuk status untuk memilih, lalu tekan Simpan. Pilihan yang belum disimpan tidak tercatat di riwayat.'}
        </p>

        {draftStatus === 'failed' ? (
          <label className="field fail-field">
            <span className="field-label">Alasan gagal antar</span>
            <select
              value={draftFailureReason}
              onChange={(event) => setDraftFailureReason(event.target.value)}
            >
              <option value="">Pilih alasan...</option>
              {FAILURE_REASONS.map((reason) => (
                <option key={reason} value={reason}>
                  {reason}
                </option>
              ))}
            </select>
          </label>
        ) : null}

        {pkg.status === 'failed' && draftStatus === 'failed' ? (
          <div className="reschedule-box">
            <span className="field-label">Jadwalkan ulang pengantaran</span>
            <div className="btn-row">
              <button
                type="button"
                className={`btn btn--sm ${draftReschedule === tomorrowKey() ? 'btn--dark' : 'btn--ghost'}`}
                aria-pressed={draftReschedule === tomorrowKey()}
                onClick={() =>
                  setDraftReschedule((prev) =>
                    prev === tomorrowKey() ? null : tomorrowKey(),
                  )
                }
              >
                <Icon name="calendar" size={16} />
                Besok
              </button>
              <input
                type="date"
                value={rescheduleDate}
                min={tomorrowKey()}
                onChange={(event) => setRescheduleDate(event.target.value)}
                aria-label="Pilih tanggal jadwal ulang"
              />
              <button
                type="button"
                className={`btn btn--sm ${draftReschedule && draftReschedule === rescheduleDate && rescheduleDate !== tomorrowKey() ? 'btn--dark' : 'btn--ghost'}`}
                aria-pressed={Boolean(
                  draftReschedule && draftReschedule === rescheduleDate,
                )}
                disabled={!rescheduleDate}
                onClick={() =>
                  setDraftReschedule((prev) =>
                    prev === rescheduleDate ? null : rescheduleDate,
                  )
                }
              >
                Pilih tanggal
              </button>
            </div>
            <p className="field-hint">
              {draftReschedule
                ? `Jadwal ulang ke ${formatScheduleDate(draftReschedule)} belum tersimpan. Tekan Simpan untuk menerapkan.`
                : 'Pilih Besok atau tanggal lain, lalu tekan Simpan.'}
            </p>
          </div>
        ) : null}

        <div className={`detail-save-bar ${dirty ? 'is-dirty' : ''}`}>
          <span role="status">
            {dirty ? 'Ada perubahan belum tersimpan' : 'Tidak ada perubahan'}
          </span>
          <button
            type="button"
            className="btn btn--save"
            onClick={saveChanges}
            disabled={!dirty}
          >
            <Icon name="check" size={16} strokeWidth={2.4} />
            Simpan
          </button>
        </div>

        {pkg.attempts?.length ? (
          <div className="attempts-box">
            <span className="field-label">Riwayat percobaan antar</span>
            <ul className="attempts-list">
              {[...pkg.attempts].reverse().map((attempt) => (
                <li key={attempt.id}>
                  <span>{formatScheduleDate(attempt.date)}</span>
                  <strong>{attemptLabel(attempt)}</strong>
                </li>
              ))}
            </ul>
          </div>
        ) : null}


        {!active ? (
          <div className="detail-proof">
            <span className="field-label">Foto bukti pengiriman</span>
            <ProofPhotoButton packageId={pkg.id} />
          </div>
        ) : null}

        {(active || !linked) ? (
          <div className="detail-actions">
            {active && onStartNavigation ? (
              <button
                type="button"
                className="btn btn--accent"
                onClick={() => onStartNavigation(pkg)}
              >
                <Icon name="navigation" size={17} />
                Mulai navigasi
              </button>
            ) : null}
            {active && onOpenRoute ? (
              <button
                type="button"
                className="btn btn--ghost"
                onClick={() => onOpenRoute(pkg)}
              >
                <Icon name="route" size={17} />
                Buka rute antar
              </button>
            ) : null}
            {!linked ? (
              <>
                {tel ? (
                  <a className="btn btn--ghost" href={tel}>
                    <Icon name="phone" size={17} />
                    Telepon
                  </a>
                ) : null}
                {wa ? (
                  <a className="btn btn--ghost" href={wa} target="_blank" rel="noreferrer">
                    <Icon name="message" size={17} />
                    WhatsApp
                  </a>
                ) : null}
              </>
            ) : null}
          </div>
        ) : null}

        <div className="detail-actions detail-actions--backup">
          <a
            className="btn btn--ghost btn--sm"
            href={googleMapsNavigateUrl(pkg)}
            target="_blank"
            rel="noreferrer"
          >
            <Icon name="map" size={15} />
            Google Maps (cadangan)
          </a>
        </div>

        <div className="detail-footer">
          {onShowOnMap ? (
            <button type="button" className="btn btn--ghost" onClick={onShowOnMap}>
              <Icon name="map" size={17} />
              Lihat di peta
            </button>
          ) : null}
          <button type="button" className="btn btn--ghost" onClick={() => onEdit(pkg)}>
            <Icon name="edit" size={17} />
            Ubah
          </button>
          <button
            type="button"
            className="btn btn--danger-ghost"
            onClick={() => {
              if (window.confirm(`Hapus paket "${pkg.name}"?`)) onDelete(pkg.id)
            }}
          >
            <Icon name="trash" size={17} />
            Hapus
          </button>
        </div>
      </div>
    </Sheet>
  )
}
