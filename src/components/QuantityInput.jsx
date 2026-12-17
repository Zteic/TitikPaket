import Icon from './Icon'

export default function QuantityInput({ value, onChange, min = 1, max = 999 }) {
  const clamp = (next) => {
    const parsed = Math.floor(Number(next))
    if (!Number.isFinite(parsed)) return
    onChange(Math.min(max, Math.max(min, parsed)))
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
        value={value}
        min={min}
        max={max}
        inputMode="numeric"
        onChange={(event) => clamp(event.target.value)}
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
