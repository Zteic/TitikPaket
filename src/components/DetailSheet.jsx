import Sheet from './Sheet'
import Icon from './Icon'
import ProofPhotoButton from './ProofPhotoButton'
import StatusBadge from './StatusBadge'
import StatusPicker from './StatusPicker'
import RatingControl, { RatingBadge } from './RatingControl'
import { FAILURE_REASONS } from '../lib/constants'
import { distanceMeters, formatDistance, googleMapsNavigateUrl, isActiveDelivery } from '../lib/geo'
import { formatScheduleDate } from '../lib/schedule'
import { telLink, waLink, formatDate, formatRupiah } from '../lib/utils'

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
}) {
  if (!pkg) return null
  const distance = myPos ? distanceMeters(myPos, pkg) : null
  const active = isActiveDelivery(pkg)
  const linked = Boolean(recipient)
  const wa = linked ? null : waLink(pkg.phone)
  const tel = linked ? null : telLink(pkg.phone)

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
        <StatusPicker value={pkg.status} onChange={(status) => onStatusChange(pkg.id, status)} />

        {pkg.status === 'failed' ? (
          <label className="field fail-field">
            <span className="field-label">Alasan gagal antar</span>
            <select
              value={pkg.failureReason || ''}
              onChange={(event) =>
                onUpdate?.(pkg.id, { failureReason: event.target.value })
              }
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

        {!active && recipient ? (
          <>
            <RatingControl pkg={pkg} onRate={onUpdate} />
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
