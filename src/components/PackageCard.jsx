import Icon from './Icon'
import StatusBadge from './StatusBadge'
import { RatingBadge } from './RatingControl'
import { ratingMeta } from '../lib/constants'
import { distanceMeters, formatDistance, isActiveDelivery } from '../lib/geo'
import { formatScheduleDate, isTodayKey } from '../lib/schedule'
import { formatRupiah } from '../lib/utils'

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
      role="button"
      tabIndex={0}
      onClick={() => onOpen(pkg)}
      onKeyDown={handleKeyDown}
    >
      <div className="pkg-head">
        <div className="pkg-title">
          <div className="pkg-name-row">
            {orderNumber ? (
              <span className="pkg-order" aria-label={`Urutan antar ${orderNumber}`}>
                {orderNumber}
              </span>
            ) : null}
            <h3>{pkg.name}</h3>
          </div>
          {pkg.phone ? <span className="pkg-phone">{pkg.phone}</span> : null}
          <span className="pkg-rating">
            <RatingBadge rating={aggregate?.rating} />
          </span>
        </div>
        <StatusBadge status={pkg.status} short />
      </div>

      {pkg.address ? <p className="pkg-addr">{pkg.address}</p> : null}
      {pkg.note ? <p className="pkg-note">{pkg.note}</p> : null}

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
            {formatDistance(distance)}
          </span>
        ) : null}
      </div>

      {orderNumber ? (
        <div className="pkg-actions" onClick={(event) => event.stopPropagation()}>
          <div className="pkg-order-actions">
            <button
              type="button"
              className="reorder-btn"
              onClick={onMoveUp}
              disabled={!canMoveUp}
              aria-label={`Naikkan urutan ${pkg.name}`}
            >
              <Icon name="chevronUp" size={15} strokeWidth={2.4} />
            </button>
            <button
              type="button"
              className="reorder-btn"
              onClick={onMoveDown}
              disabled={!canMoveDown}
              aria-label={`Turunkan urutan ${pkg.name}`}
            >
              <Icon name="chevronDown" size={15} strokeWidth={2.4} />
            </button>
          </div>
        </div>
      ) : null}
    </article>
  )
}
