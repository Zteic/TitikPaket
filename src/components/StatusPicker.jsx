import { STATUS, STATUS_ORDER } from '../lib/constants'
import Icon from './Icon'

export default function StatusPicker({ value, onChange }) {
  return (
    <div className="status-picker" role="group" aria-label="Ubah status paket">
      {STATUS_ORDER.map((key) => {
        const active = value === key
        const meta = STATUS[key]
        return (
          <button
            key={key}
            type="button"
            className={`status-option status-option--${key} ${
              active ? 'is-active' : ''
            }`}
            onClick={() => onChange(key)}
            aria-pressed={active}
          >
            {active ? <Icon name="check" size={15} strokeWidth={2.4} /> : null}
            {meta.label}
          </button>
        )
      })}
    </div>
  )
}
