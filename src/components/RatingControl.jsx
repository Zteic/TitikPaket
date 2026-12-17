import Icon from './Icon'
import {
  RATING_TAGS,
  RECIPIENT_RATING_ORDER,
  RECIPIENT_RATINGS,
  ratingMeta,
} from '../lib/constants'
import { formatDate } from '../lib/utils'

export function RatingBadge({ rating }) {
  const meta = ratingMeta(rating)
  return (
    <span
      className={`rating-badge rating-badge--${meta.key}`}
      aria-label={`Penilaian kurir: ${meta.label}`}
    >
      <Icon name={meta.icon} size={12} strokeWidth={2.6} />
      {meta.label}
    </span>
  )
}

// Kontrol penilaian manual kurir. compact=true hanya tiga tombol tingkat
// (dipakai di detail paket setelah status selesai), versi penuh menambah
// label alasan, tombol reset, dan info terakhir dinilai.
export default function RatingControl({ recipient, onRate, compact = false }) {
  if (!recipient || !onRate) return null
  const rating = recipient.rating || null
  const tags = Array.isArray(recipient.ratingTags) ? recipient.ratingTags : []

  const choose = (key) => {
    if (rating === key) {
      onRate(recipient.id, { rating: null, ratingTags: [], ratedAt: null })
      return
    }
    onRate(recipient.id, { rating: key, ratedAt: Date.now() })
  }

  const toggleTag = (key) => {
    const next = tags.includes(key)
      ? tags.filter((tag) => tag !== key)
      : [...tags, key]
    onRate(recipient.id, {
      ratingTags: next,
      ...(rating ? { ratedAt: Date.now() } : {}),
    })
  }

  return (
    <div className={`rating-control ${compact ? 'rating-control--compact' : ''}`}>
      <div className="rating-head">
        <span className="field-label rating-label">
          Penilaian Anda sebagai kurir
        </span>
        {!compact && rating ? (
          <button
            type="button"
            className="link-btn rating-reset"
            onClick={() =>
              onRate(recipient.id, { rating: null, ratingTags: [], ratedAt: null })
            }
          >
            Kembalikan ke belum dinilai
          </button>
        ) : null}
      </div>
      <div
        className="rating-options"
        role="group"
        aria-label={`Nilai penerima ${recipient.name}`}
      >
        {RECIPIENT_RATING_ORDER.map((key) => {
          const meta = RECIPIENT_RATINGS[key]
          const active = rating === key
          return (
            <button
              key={key}
              type="button"
              className={`rating-option rating-option--${key} ${active ? 'is-active' : ''}`}
              aria-pressed={active}
              aria-label={
                active
                  ? `${meta.label} (terpilih, ketuk lagi untuk membatalkan)`
                  : `Nilai ${meta.label}: ${meta.hint}`
              }
              title={meta.hint}
              onClick={() => choose(key)}
            >
              <Icon name={meta.icon} size={16} strokeWidth={2.6} />
              {meta.label}
            </button>
          )
        })}
      </div>
      {!compact ? (
        <>
          <div
            className="rating-tags"
            role="group"
            aria-label="Label alasan penilaian (opsional)"
          >
            {RATING_TAGS.map((tag) => {
              const active = tags.includes(tag.key)
              return (
                <button
                  key={tag.key}
                  type="button"
                  className={`rating-tag ${active ? 'is-active' : ''}`}
                  aria-pressed={active}
                  onClick={() => toggleTag(tag.key)}
                >
                  {tag.label}
                </button>
              )
            })}
          </div>
          <p className="rating-note">
            {rating && recipient.ratedAt
              ? `Terakhir dinilai ${formatDate(recipient.ratedAt)}. `
              : 'Belum dinilai. '}
            Penilaian ini pribadi, hanya untuk Anda sebagai kurir, dan tidak
            ditampilkan ke penerima.
          </p>
        </>
      ) : (
        <p className="rating-note">
          Opsional — perbarui penilaian penerima ini bila perlu.
        </p>
      )}
    </div>
  )
}
