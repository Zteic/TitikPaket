import Icon from './Icon'
import StatusBadge from './StatusBadge'
import { RatingBadge } from './RatingControl'
import { ratingMeta } from '../lib/constants'
import { distanceMeters, formatDistance, isActiveDelivery } from '../lib/geo'
import { formatScheduleDate, isTodayKey } from '../lib/schedule'
import { formatRupiah } from '../lib/utils'
import { isExampleRecipient } from '../lib/uxRilis3'

// Card paket memakai struktur dan ukuran yang sama dengan card penerima
// (rcp-top, rcp-info, rcp-title). Tombol naik/turun urutan berada di sisi
// kanan card, sejajar vertikal di tengah, supaya tidak menumpuk di bawah.
export default function PackageCard({
  pkg,
  aggregate,
  myPos,
  onOpen,
  orderNumber = null,
  canMoveUp = false,
  canMoveDown = false,
  onMoveUp,
  onMoveDown,
}) {
  const meta = ratingMeta(aggregate?.rating)
  const distance = myPos ? distanceMeters(myPos, pkg) : null
  const active = isActiveDelivery(pkg)
  const schedule = formatScheduleDate(pkg.deliveryDate)

  const handleKeyDown = (event) => {
    if (event.target !== event.currentTarget) return
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      onOpen(pkg)
    }
  }

  return (
    <article
      className={`pkg-card rcp-card rcp-card--${meta.key}`}
      aria-label={`${pkg.name}, penilaian kurir ${meta.label}`}
      role="button"
      tabIndex={0}
      onClick={() => onOpen(pkg)}
      onKeyDown={handleKeyDown}
    >
      <div className="rcp-top">
        <div className="rcp-info">
          <div className="rcp-title">
            {orderNumber ? (
              <span className="pkg-order" aria-label={`Urutan antar ${orderNumber}`}>
                {orderNumber}
              </span>
            ) : null}
            <h3>{pkg.name}</h3>
            <RatingBadge rating={aggregate?.rating} />
            <StatusBadge status={pkg.status} short />
            {pkg.isExample || isExampleRecipient(pkg) ? (
              <span className="badge badge--example">Contoh</span>
            ) : null}
          </div>
          <span className="pkg-phone">{pkg.phone || 'Tanpa nomor telepon'}</span>
          {pkg.address ? <p className="pkg-addr">{pkg.address}</p> : null}
          <div className="pkg-meta">
            <span className={isTodayKey(pkg.deliveryDate) && active ? 'meta-today' : ''}>
              <Icon name="calendar" size={13} />
              {schedule}
            </span>
            <span>
              <Icon name="package" size={13} />
              {pkg.quantity} paket
            </span>
            {pkg.codAmount > 0 ? (
              <span className="meta-cod">
                <Icon name="wallet" size={13} />
                COD {formatRupiah(pkg.codAmount)}
              </span>
            ) : null}
            {distance !== null ? (
              <span>
                <Icon name="target" size={13} />
                {formatDistance(distance)} garis lurus
              </span>
            ) : null}
            {pkg.note ? (
              <span className="pkg-note-inline" title={pkg.note}>
                <Icon name="message" size={13} />
                {pkg.note}
              </span>
            ) : null}
          </div>
        </div>

        {orderNumber ? (
          <div
            className="pkg-reorder"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              className="reorder-btn"
              onClick={onMoveUp}
              disabled={!canMoveUp}
              aria-label={`Naikkan urutan ${pkg.name}`}
              title="Naikkan urutan"
            >
              <Icon name="chevronUp" size={16} strokeWidth={2.4} />
            </button>
            <button
              type="button"
              className="reorder-btn"
              onClick={onMoveDown}
              disabled={!canMoveDown}
              aria-label={`Turunkan urutan ${pkg.name}`}
              title="Turunkan urutan"
            >
              <Icon name="chevronDown" size={16} strokeWidth={2.4} />
            </button>
          </div>
        ) : null}
      </div>
    </article>
  )
}
