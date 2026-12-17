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

// Satu baris highlight ringkas agregat penilaian penerima: badge + rincian
// kecil, supaya sheet tidak ramai. Aturan agregat ada di lib/rating.js.
export function RatingSummary({ aggregate }) {
  if (!aggregate) return null
  return (
    <div className="rating-summary">
      <RatingBadge rating={aggregate.rating} />
      <span className="rating-summary-text">{aggregate.summary}</span>
    </div>
  )
}

// Kontrol penilaian kurir untuk satu pesanan selesai. Menulis ke paket itu
// (courierRating), bukan label permanen penerima; penilaian keseluruhan
// penerima dihitung ulang otomatis dari 5 penilaian pesanan terakhir.
export default function RatingControl({ pkg, onRate }) {
  if (!pkg || !onRate) return null
  const rating = pkg.courierRating || null
  const tags = Array.isArray(pkg.courierRatingTags) ? pkg.courierRatingTags : []

  const choose = (key) => {
    if (rating === key) {
      onRate(pkg.id, {
        courierRating: null,
        courierRatingTags: [],
        courierRatedAt: null,
      })
      return
    }
    onRate(pkg.id, { courierRating: key, courierRatedAt: Date.now() })
  }

  const toggleTag = (key) => {
    const next = tags.includes(key)
      ? tags.filter((tag) => tag !== key)
      : [...tags, key]
    onRate(pkg.id, {
      courierRatingTags: next,
      ...(rating ? { courierRatedAt: Date.now() } : {}),
    })
  }

  return (
    <div className="rating-control">
      <div className="rating-head">
        <span className="field-label rating-label">
          Nilai pengiriman ini
        </span>
        {rating ? (
          <button
            type="button"
            className="link-btn rating-reset"
            onClick={() =>
              onRate(pkg.id, {
                courierRating: null,
                courierRatingTags: [],
                courierRatedAt: null,
              })
            }
          >
            Hapus penilaian pesanan ini
          </button>
        ) : null}
      </div>
      <div
        className="rating-options"
        role="group"
        aria-label={`Nilai pengiriman untuk ${pkg.name}`}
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
        {rating && pkg.courierRatedAt
          ? `Pesanan ini dinilai ${formatDate(pkg.courierRatedAt)}. `
          : 'Pesanan ini belum dinilai. '}
        Penilaian keseluruhan penerima dihitung dari 5 penilaian pesanan
        terakhir: merah hanya bila minimal 2 bermasalah, hijau bila minimal
        3 penilaian tanpa bermasalah dan mayoritas lancar. Pribadi untuk
        Anda sebagai kurir, tidak ditampilkan ke penerima.
      </p>
    </div>
  )
}
