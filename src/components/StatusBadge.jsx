import { STATUS } from '../lib/constants'

export default function StatusBadge({ status, short = false }) {
  const meta = STATUS[status] || STATUS.pending
  return (
    <span className={`badge badge--${meta.key}`}>
      <span className="badge-dot" aria-hidden="true" />
      {short ? meta.short : meta.label}
    </span>
  )
}
