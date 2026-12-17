import Icon from './Icon'
import StatusBadge from './StatusBadge'
import { RatingBadge } from './RatingControl'
import { ratingMeta } from '../lib/constants'
import { formatScheduleDate } from '../lib/schedule'
import { isExampleRecipient } from '../lib/uxRilis3'

export default function RecipientCard({
  recipient,
  aggregate,
  stats,
  todayOrder,
  selected,
  selectable = false,
  onToggleSelect,
  onOpen,
}) {
  const handleKeyDown = (event) => {
    if (event.target !== event.currentTarget) return
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      if (selectable) onToggleSelect(recipient.id)
      else onOpen(recipient)
    }
  }

  const meta = ratingMeta(aggregate?.rating)

  return (
    <article
      className={`pkg-card rcp-card rcp-card--${meta.key} ${selected ? 'is-selected' : ''}`}
      aria-label={selectable ? `${selected ? 'Batalkan pilihan' : 'Pilih'} ${recipient.name}` : `${recipient.name}, penilaian kurir ${meta.label}`}
      aria-pressed={selectable ? selected : undefined}
      role="button"
      tabIndex={0}
      onClick={() => (selectable ? onToggleSelect(recipient.id) : onOpen(recipient))}
      onKeyDown={handleKeyDown}
    >
      <div className="rcp-top">
        {selectable ? (
          <label className="check-wrap" onClick={(event) => event.stopPropagation()}>
            <input
              type="checkbox"
              checked={selected}
              onChange={() => onToggleSelect(recipient.id)}
              aria-label={`Pilih ${recipient.name}`}
            />
          </label>
        ) : null}

        <div className="rcp-info">
          <div className="rcp-title">
            <h3>{recipient.name}</h3>
            <RatingBadge rating={aggregate?.rating} />
            {todayOrder ? <StatusBadge status={todayOrder.status} short /> : null}
            {isExampleRecipient(recipient) ? (
              <span className="badge badge--example">Contoh</span>
            ) : null}
          </div>
          <span className="pkg-phone">{recipient.phone || 'Tanpa nomor telepon'}</span>
          {recipient.address ? <p className="pkg-addr">{recipient.address}</p> : null}
          <div className="pkg-meta">
            <span>
              <Icon name="users" size={13} />
              {stats.orders} pesanan
            </span>
            {stats.last ? (
              <span>
                <Icon name="calendar" size={13} />
                Terakhir {formatScheduleDate(stats.last.deliveryDate)}
              </span>
            ) : null}
          </div>
        </div>
      </div>
    </article>
  )
}
