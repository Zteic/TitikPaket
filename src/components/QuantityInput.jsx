import { useState } from 'react'
import Icon from './Icon'

export default function QuantityInput({ value, onChange, min = 1, max = 999 }) {
  const [draft, setDraft] = useState(String(value))
  const [lastValue, setLastValue] = useState(value)
  if (value !== lastValue) {
    setLastValue(value)
    setDraft(String(value))
  }

  const clamp = (next) => {
    const parsed = Math.floor(Number(next))
    if (!Number.isFinite(parsed)) return
    onChange(Math.min(max, Math.max(min, parsed)))
  }

  const handleChange = (event) => {
    const raw = event.target.value
    setDraft(raw)
    // Let the field be emptied while typing; only commit real numbers.
    if (raw.trim() !== '') clamp(raw)
  }

  const handleBlur = () => {
    if (draft.trim() === '' || !Number.isFinite(Number(draft))) {
      setDraft(String(value))
      return
    }
    clamp(draft)
    setDraft(String(Math.min(max, Math.max(min, Math.floor(Number(draft))))))
  }

  return (
    <div className="qty-control">
      <button
        type="button"
        className="qty-btn"
        onClick={() => clamp(value - 1)}
        disabled={value <= min}
        aria-label="Kurangi jumlah paket"
      >
        <Icon name="minus" size={16} strokeWidth={2.4} />
      </button>
      <input
        type="number"
        className="qty-value"
        value={draft}
        min={min}
        max={max}
        inputMode="numeric"
        onChange={handleChange}
        onBlur={handleBlur}
        aria-label="Jumlah paket"
      />
      <button
        type="button"
        className="qty-btn"
        onClick={() => clamp(value + 1)}
        disabled={value >= max}
        aria-label="Tambah jumlah paket"
      >
        <Icon name="plus" size={16} strokeWidth={2.4} />
      </button>
    </div>
  )
}
