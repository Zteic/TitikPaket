import { useState } from 'react'
import Sheet from './Sheet'
import Icon from './Icon'
import ProofPhotoButton from './ProofPhotoButton'
import StatusBadge from './StatusBadge'
import StatusPicker from './StatusPicker'
import RatingControl, { RatingBadge } from './RatingControl'
import { FAILURE_REASONS } from '../lib/constants'
import { distanceMeters, formatDistance, googleMapsNavigateUrl, isActiveDelivery } from '../lib/geo'
import { formatScheduleDate, tomorrowKey } from '../lib/schedule'
import { attemptLabel } from '../lib/attempts'
import { usePackages } from '../context/packagesContext'
import { useToast } from '../context/toastContext'
import { telLink, waLink, formatDate, formatRupiah } from '../lib/utils'
import RecipientPhotoField from './RecipientPhotoField'
import { phoneIssue } from '../lib/uxRilis2'

export default function DetailSheet({
  pkg,
  recipient,
  open,
  onClose,
  onEdit,
  onDelete,
  onShowOnMap,
  onStatusChange,
  onUpdate,
  onOpenRecipient,
  onOpenRoute,
  onStartNavigation,
  recipientAggregate,
  myPos,
  onBack = null,
  backLabel = '',
}) {
  const { reschedulePackage, restorePackageSnapshot, packages } = usePackages()
  const { notify } = useToast()
  const [rescheduleDate, setRescheduleDate] = useState(tomorrowKey())
  if (!pkg) return null
  const distance = myPos ? distanceMeters(myPos, pkg) : null
  const active = isActiveDelivery(pkg)
  const contactPhone = pkg.phone || recipient?.phone || ''
  const wa = waLink(contactPhone)
  const tel = telLink(contactPhone)
  const snapshotIndex = packages.findIndex((item) => item.id === pkg.id)
  const undoSnapshot = {
    label: 'Urungkan',
    onClick: () => restorePackageSnapshot(pkg, snapshotIndex),
  }
  const handleReschedule = (date, label) => {
    if (!date || date < tomorrowKey()) {
      notify('Tanggal jadwal ulang harus besok atau setelahnya.', 'error')
      return
    }
    if (reschedulePackage(pkg.id, date)) {
      notify(`${pkg.name} dijadwalkan ulang ${label}.`, 'default', undoSnapshot)
      onClose()
    }
  }
  const handleRate = (id, patch) => {
    onUpdate?.(id, patch)
    notify('Penilaian tersimpan.', 'default', undoSnapshot)
  }

  return (
    <Sheet open={open} title="Detail paket" onClose={onClose}>
      <div className="detail">
        {onBack ? (
          <button type="button" className="link-btn history-back" onClick={onBack}>
            ← {backLabel || 'Kembali'}
          </button>
        ) : null}
        <div className="detail-head">
          <div>
            <h3>{pkg.name}</h3>
            <p className="detail-sub">
              {contactPhone || 'Tanpa nomor telepon'}
              {distance !== null ? ` • ${formatDistance(distance)} garis lurus dari lokasi Anda` : ''}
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

        <div className="detail-row">
          <Icon name="package" size={17} />
          <p>
            {pkg.trackingNumber ? (
              <>
                No. resi <strong>{pkg.trackingNumber}</strong>
              </>
            ) : (
              'No. resi belum diisi'
            )}
            <button
              type="button"
              className="link-btn detail-link"
              onClick={() => onEdit(pkg)}
            >
              {pkg.trackingNumber ? 'Ubah nomor resi' : 'Isi nomor resi'}
            </button>
          </p>
        </div>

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

{recipient ? (
          <>
            <RecipientPhotoField
              key={recipient.id}
              recipientId={recipient.id}
              immediate
              editable
              hideWhenEmpty={false}
            />
            <p className="field-hint">
              Foto patokan penerima. Riwayat pesanan hanya bisa dibuka dari
              tab Penerima.
            </p>
          </>
        ) : null}

        <div className="detail-row">
          <Icon name="pin" size={17} />
          <p>
            Pin tujuan tersimpan{pkg.address ? ` di ${pkg.address}` : ''}.
            {onShowOnMap ? (
              <button
                type="button"
                className="link-btn detail-link"
                onClick={() => onShowOnMap(pkg)}
              >
                Lihat pin di peta
              </button>
            ) : null}
          </p>
        </div>

        <div className="detail-row">
          <Icon name="clock" size={17} />
          <p>Diperbarui {formatDate(pkg.updatedAt)}</p>
        </div>

        <div className="divider" />

        <span className="field-label">Status pengantaran</span>
        <StatusPicker value={pkg.status} onChange={(status) => onStatusChange(pkg.id, status)} />
        <p className="field-hint save-pattern-hint">
          Ketuk status langsung tersimpan.
        </p>

        {pkg.status === 'failed' ? (
          <label className="field fail-field">
            <span className="field-label">Alasan gagal antar</span>
            <select
              value={pkg.failureReason || ''}
              onChange={(event) => {
                onUpdate?.(pkg.id, { failureReason: event.target.value })
                notify('Alasan gagal tersimpan.', 'default', undoSnapshot)
              }}
            >
              <option value="">Pilih alasan...</option>
              {FAILURE_REASONS.map((reason) => (
                <option key={reason} value={reason}>
                  {reason}
                </option>
              ))}
            </select>
            <span className="field-hint">Alasan langsung tersimpan.</span>
          </label>
        ) : null}

        {pkg.status === 'failed' ? (
          <div className="reschedule-box">
            <span className="field-label">Jadwalkan ulang pengantaran</span>
            <div className="btn-row">
              <button
                type="button"
                className="btn btn--accent btn--sm"
                onClick={() => handleReschedule(tomorrowKey(), 'besok')}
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
                className="btn btn--ghost btn--sm"
                disabled={!rescheduleDate || rescheduleDate < tomorrowKey()}
                onClick={() =>
                  handleReschedule(
                    rescheduleDate,
                    formatScheduleDate(rescheduleDate),
                  )
                }
              >
                Jadwalkan
              </button>
            </div>
          </div>
        ) : null}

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

        {!active && recipient ? (
          <>
            <RatingControl pkg={pkg} onRate={handleRate} />
            <p className="field-hint save-pattern-hint">
              Penilaian langsung tersimpan.
            </p>
            {recipientAggregate ? (
              <div className="rating-summary">
                <RatingBadge rating={recipientAggregate.rating} />
              </div>
            ) : null}
          </>
        ) : null}

        {!active ? (
          <div className="detail-proof">
            <span className="field-label">Foto bukti pengiriman</span>
            <ProofPhotoButton packageId={pkg.id} />
          </div>
        ) : null}

        {(active || tel || wa) ? (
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
          </div>
        ) : null}

{phoneIssue(contactPhone, tel, wa) ? (
          <p className="field-hint phone-issue" role="status">
            {phoneIssue(contactPhone, tel, wa)}
          </p>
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
            <button type="button" className="btn btn--ghost" onClick={() => onShowOnMap(pkg)}>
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
              if (
                window.confirm(
                  `Hapus paket "${pkg.name}"? Riwayat percobaan, penilaian pesanan ini, dan foto bukti ikut hilang. Data penerima tetap tersimpan.`,
                )
              )
                onDelete(pkg.id)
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
