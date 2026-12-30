import Icon from './Icon'
import StatusBadge from './StatusBadge'
import { formatScheduleDate } from '../lib/schedule'

export default function RecipientCard({
  recipient,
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
      onOpen(recipient)
    }
  }

  return (
    <article
      className={`pkg-card rcp-card ${selected ? 'is-selected' : ''}`}
      aria-label={recipient.name}
      role="button"
      tabIndex={0}
      onClick={() => onOpen(recipient)}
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
            {todayOrder ? <StatusBadge status={todayOrder.status} short /> : null}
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
