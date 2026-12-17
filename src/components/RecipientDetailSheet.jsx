import { useState } from 'react'
import Sheet from './Sheet'
import Icon from './Icon'
import StatusBadge from './StatusBadge'
import { RatingBadge, RatingSummary } from './RatingControl'
import { FAILURE_REASONS, STATUS, STATUS_ORDER } from '../lib/constants'
import ConfirmDialog from './ConfirmDialog'
import { phoneIssue } from '../lib/uxRilis2'
import { distanceMeters, formatDistance, googleMapsNavigateUrl, isActiveDelivery } from '../lib/geo'
import RecipientPhotoField from './RecipientPhotoField'
import { aggregateRating, ratingTagLabels } from '../lib/rating'
import { formatScheduleDate, todayKey } from '../lib/schedule'
import { attemptLabel } from '../lib/attempts'
import { formatDate, formatRupiah, telLink, waLink } from '../lib/utils'
import { PRIVATE_NOTE_MAX } from '../lib/storage'
import { useToast } from '../context/toastContext'

// Dua mode sheet penerima:
// - mode "detail" (dari navbar Penerima / detail paket): informasi lengkap
//   data penerima: statistik, agregat penilaian ringkas, catatan pribadi,
//   arsip/edit/hapus. Tombol Riwayat hanya tampil bila allowHistory
//   (dibuka lewat navbar Penerima); jalur lain tidak bisa membuka riwayat.
// - mode "delivery" (dari navbar Peta): hanya yang dibutuhkan saat
//   mengantar: nama, badge agregat kecil, alamat/petunjuk, paket aktif
//   hari ini, Telepon/WhatsApp/Navigasi, dan aksi antar. Tanpa riwayat,
//   catatan pribadi, kontrol penilaian, arsip, edit, dan statistik lama.
export default function RecipientDetailSheet({
  recipient,
  orders,
  open,
  mode = 'detail',
  allowHistory = false,
  onClose,
  onEdit,
  onDelete,
  onEnsure,
  onCancelDelivery,
  onShowOnMap,
  onOpenOrder,
  onStartNavigation,
  onUpdate,
  onStatusChange,
  initialHistoryOpen = false,
  myPos,
}) {
  const [historyOpen, setHistoryOpen] = useState(initialHistoryOpen)
  const [removeConfirmOpen, setRemoveConfirmOpen] = useState(false)
  const [failPkgId, setFailPkgId] = useState(null)
  const [failReason, setFailReason] = useState('')
  const [historyStatus, setHistoryStatus] = useState('all')
  const [historyDate, setHistoryDate] = useState('')
  const { notify } = useToast()
  const [privateNote, setPrivateNote] = useState(recipient?.privateNote || '')
  const [noteSaved, setNoteSaved] = useState(false)

  if (!recipient) return null

  const delivery = mode === 'delivery'
  const today = todayKey()
  const todayOrders = orders.filter(
    (pkg) => pkg.deliveryDate === today && isActiveDelivery(pkg),
  )
  const todayOrder = orders.find(
    (pkg) =>
      pkg.deliveryDate === today &&
      pkg.status !== 'failed' &&
      pkg.status !== 'returned',
  )
  const distance = myPos ? distanceMeters(myPos, recipient) : null
  const tel = telLink(recipient.phone)
  const wa = waLink(recipient.phone)
  const aggregate = aggregateRating(recipient, orders)
  const sorted = [...orders].sort(
    (a, b) =>
      b.deliveryDate.localeCompare(a.deliveryDate) || b.createdAt - a.createdAt,
  )
  const totalPackages = orders.reduce((total, pkg) => total + pkg.quantity, 0)
  const delivered = orders.filter((pkg) => pkg.status === 'delivered').length
  const isRegular = delivered >= 3
  const archived = Boolean(recipient.archivedAt)
  const noteDirty = privateNote.trim() !== (recipient.privateNote || '')

  const savePrivateNote = () => {
    if (!noteDirty || !onUpdate) return
    onUpdate(recipient.id, { privateNote: privateNote.trim() })
    setNoteSaved(true)
  }

  // Menutup sheet (Escape, backdrop, tombol tutup) saat catatan masih
  // diketik menyimpan catatan dulu, tidak membuangnya.
  const handleClose = () => {
    if (noteDirty) savePrivateNote()
    onClose()
  }

  const handleArchiveToggle = () => {
    if (archived) {
      onUpdate?.(recipient.id, { archivedAt: null })
      notify(`${recipient.name} dipulihkan dari arsip.`, 'default', {
        label: 'Urungkan',
        onClick: () =>
          onUpdate?.(recipient.id, { archivedAt: recipient.archivedAt }),
      })
      return
    }
    if (
      window.confirm(
        `Arsipkan "${recipient.name}"? Penerima disembunyikan dari daftar utama. Riwayat, penilaian, foto, dan catatan pribadi tetap tersimpan dan bisa dipulihkan.`,
      )
    ) {
      onUpdate?.(recipient.id, { archivedAt: Date.now() })
      notify(`${recipient.name} diarsipkan.`, 'default', {
        label: 'Urungkan',
        onClick: () => onUpdate?.(recipient.id, { archivedAt: null }),
      })
    }
  }

  // Sheet riwayat khusus penerima ini, dibuka dari tombol Riwayat.
  if (historyOpen && !delivery && allowHistory) {
    const filteredHistory = sorted.filter(
      (pkg) =>
        (historyStatus === 'all' || pkg.status === historyStatus) &&
        (!historyDate || pkg.deliveryDate === historyDate),
    )
    const historyFiltered = historyStatus !== 'all' || Boolean(historyDate)
    return (
      <Sheet
        open={open}
        title={`Riwayat pesanan ${recipient.name}`}
        onClose={handleClose}
      >
        <div className="detail">
          <button
            type="button"
            className="link-btn history-back"
            onClick={() => setHistoryOpen(false)}
          >
            ← Kembali ke data penerima
          </button>
          <RatingSummary aggregate={aggregate} />
          {sorted.length === 0 ? (
            <p className="empty-inline">
              Belum ada pesanan untuk penerima ini.
            </p>
          ) : (
            <>
              <div className="history-filters">
                <label className="history-filter">
                  <span>Status</span>
                  <select
                    value={historyStatus}
                    onChange={(event) => setHistoryStatus(event.target.value)}
                  >
                    <option value="all">Semua status</option>
                    {STATUS_ORDER.map((key) => (
                      <option key={key} value={key}>
                        {STATUS[key].label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="history-filter">
                  <span>Tanggal</span>
                  <input
                    type="date"
                    value={historyDate}
                    onChange={(event) => setHistoryDate(event.target.value)}
                    aria-label="Filter tanggal riwayat"
                  />
                </label>
                {historyFiltered ? (
                  <button
                    type="button"
                    className="icon-btn history-filter-reset"
                    onClick={() => {
                      setHistoryStatus('all')
                      setHistoryDate('')
                    }}
                    aria-label="Reset filter riwayat"
                  >
                    <Icon name="refresh" size={16} />
                  </button>
                ) : null}
              </div>
              {historyFiltered ? (
                <p className="history-result">
                  Menampilkan {filteredHistory.length} dari {sorted.length} pesanan
                </p>
              ) : null}
              {filteredHistory.length === 0 ? (
                <p className="empty-inline">Tidak ada riwayat yang cocok dengan filter.</p>
              ) : (
                <div className="history-list">
                  {filteredHistory.map((pkg) => {
                    const finished = !isActiveDelivery(pkg)
                    const tagLabels = ratingTagLabels(pkg.courierRatingTags)
                    return (
                      <button
                        key={pkg.id}
                        type="button"
                        className="history-item history-item--rich"
                        onClick={() => onOpenOrder(pkg, { fromHistory: true })}
                      >
                        <span className="history-date">
                          <Icon name="calendar" size={14} />
                          {formatScheduleDate(pkg.deliveryDate)}
                        </span>
                        <span className="history-main history-main--rich">
                          {pkg.quantity} paket
                          {pkg.codAmount > 0
                            ? ` • COD ${formatRupiah(pkg.codAmount)}`
                            : ''}
                          {pkg.note ? ` • ${pkg.note}` : ''}
                          {pkg.attempts?.length ? (
                            <span className="history-attempts">
                              Percobaan: {pkg.attempts.map((attempt) => `${formatScheduleDate(attempt.date)} ${attemptLabel(attempt)}`).join('; ')}
                            </span>
                          ) : null}
                          {finished ? (
                            <span className="history-rating">
                              <RatingBadge rating={pkg.courierRating} />
                              {tagLabels.length
                                ? ` ${tagLabels.join(', ')}`
                                : pkg.courierRating
                                  ? ''
                                  : ' pesanan ini belum dinilai'}
                            </span>
                          ) : null}
                        </span>
                        <StatusBadge status={pkg.status} short />
                      </button>
                    )
                  })}
                </div>
              )}
            </>
          )}
        </div>
      </Sheet>
    )
  }

  return (
    <Sheet
      open={open}
      title={delivery ? 'Antar ke penerima' : 'Data penerima'}
      onClose={handleClose}
    >
      <div className="detail">
        <div className="detail-head">
          <div className="detail-head-main">
            <div className="detail-title-row">
              <h3>{recipient.name}</h3>
              {delivery ? (
                <RatingBadge rating={aggregate.rating} />
              ) : isRegular ? (
                <span className="repeat-badge">
                  <Icon name="refresh" size={12} />
                  Pelanggan tetap
                </span>
              ) : null}
            </div>
            <p className="detail-sub">
              {recipient.phone || 'Tanpa nomor telepon'}
              {distance !== null ? ` • ${formatDistance(distance)} garis lurus dari lokasi Anda` : ''}
            </p>
          </div>
          {todayOrder ? <StatusBadge status={todayOrder.status} short /> : null}
        </div>

        {!delivery && archived ? (
          <p className="archived-banner" role="status">
            <Icon name="archive" size={16} />
            <span>
              Penerima ini diarsipkan
              {recipient.archivedAt
                ? ` sejak ${formatDate(recipient.archivedAt)}`
                : ''}
              . Riwayat, penilaian, dan catatan pribadi tetap tersimpan.
            </span>
          </p>
        ) : null}

        <RecipientPhotoField
          key={recipient.id}
          recipientId={recipient.id}
          immediate
          editable
          hideWhenEmpty={false}
        />
        {delivery ? (
          <p className="field-hint">
            Sheet antar fokus untuk pengantaran hari ini. Foto patokan bisa
            ditambah di sini dan langsung tersimpan. Riwayat pesanan hanya
            bisa dibuka dari tab Penerima.
          </p>
        ) : !allowHistory ? (
          <p className="field-hint">
            Foto patokan bisa ditambah atau diubah di sini dan langsung
            tersimpan. Riwayat pesanan hanya bisa dibuka bila data penerima
            dibuka dari tab Penerima.
          </p>
        ) : null}

        {recipient.address ? (
          <div className="detail-row">
            <Icon name="map" size={17} />
            <p>{recipient.address}</p>
          </div>
        ) : null}

        {recipient.note ? (
          <div className="detail-row">
            <Icon name="message" size={17} />
            <p>{recipient.note}</p>
          </div>
        ) : null}

        <div className="detail-row">
          <Icon name="pin" size={17} />
          <p>
            Pin penerima tersimpan
            {recipient.address ? ` di ${recipient.address}` : ''}.
            <button
              type="button"
              className="link-btn detail-link"
              onClick={() => onShowOnMap(recipient)}
            >
              Lihat pin di peta
            </button>
          </p>
        </div>

        {delivery ? (
          todayOrders.length ? (
            <div className="delivery-orders">
              <span className="field-label">Paket hari ini</span>
              {todayOrders.map((pkg) => (
                <div key={pkg.id} className="delivery-order">
                  <button
                    type="button"
                    className="history-item history-item--rich"
                    onClick={() => onOpenOrder(pkg, { fromDelivery: true })}
                  >
                    <span className="history-main history-main--rich">
                      {pkg.quantity} paket
                      {pkg.trackingNumber ? ` • Resi ${pkg.trackingNumber}` : ''}
                      {pkg.codAmount > 0
                        ? ` • COD ${formatRupiah(pkg.codAmount)}, tagih saat diterima`
                        : ''}
                      {pkg.note ? ` • ${pkg.note}` : ''}
                      <span className="history-attempts">
                        Ketuk untuk detail paket, lalu kembali ke sheet antar ini.
                      </span>
                    </span>
                    <StatusBadge status={pkg.status} short />
                  </button>
                  <div className="btn-row delivery-order-actions">
                    <button
                      type="button"
                      className="btn btn--accent btn--sm"
                      onClick={() => onStatusChange?.(pkg.id, 'delivered')}
                    >
                      <Icon name="check" size={15} strokeWidth={2.4} />
                      Tandai terkirim
                    </button>
                    <button
                      type="button"
                      className="btn btn--danger-ghost btn--sm"
                      onClick={() => {
                        setFailPkgId(failPkgId === pkg.id ? null : pkg.id)
                        setFailReason('')
                      }}
                    >
                      <Icon name="alert" size={15} />
                      Gagal antar
                    </button>
                  </div>
                  {failPkgId === pkg.id ? (
                    <div className="fail-panel">
                      <span className="field-label">Pilih alasan gagal antar</span>
                      <div className="reason-grid">
                        {FAILURE_REASONS.map((reason) => (
                          <button
                            key={reason}
                            type="button"
                            className={`btn btn--sm ${failReason === reason ? 'btn--accent' : 'btn--ghost'}`}
                            aria-pressed={failReason === reason}
                            onClick={() => setFailReason(reason)}
                          >
                            {reason}
                          </button>
                        ))}
                      </div>
                      <button
                        type="button"
                        className="btn btn--danger-ghost btn--sm"
                        disabled={!failReason}
                        onClick={() => {
                          onStatusChange?.(pkg.id, 'failed', failReason)
                          setFailPkgId(null)
                        }}
                      >
                        Tandai gagal antar
                      </button>
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          ) : (
            <p className="empty-inline">
              Tidak ada paket aktif hari ini untuk penerima ini.
            </p>
          )
        ) : (
          <>
            <div className="route-stats detail-stats">
              <div className="stat">
                <span className="stat-value">{orders.length}</span>
                <span className="stat-label">pesanan</span>
              </div>
              <div className="stat">
                <span className="stat-value">{totalPackages}</span>
                <span className="stat-label">paket</span>
              </div>
              <div className="stat">
                <span className="stat-value">{delivered}</span>
                <span className="stat-label">terkirim</span>
              </div>
            </div>

            <RatingSummary aggregate={aggregate} />

            <div className="private-note">
              <label className="field">
                <span>Catatan pribadi kurir</span>
                <textarea
                  value={privateNote}
                  maxLength={PRIVATE_NOTE_MAX}
                  rows={3}
                  placeholder="cth. Sering minta diantar sore, anjing di halaman, COD selalu kurang..."
                  aria-describedby="private-note-hint"
                  onChange={(event) => {
                    setPrivateNote(event.target.value)
                    setNoteSaved(false)
                  }}
                  onBlur={savePrivateNote}
                />
              </label>
              <p className="field-hint" id="private-note-hint">
                Hanya untuk Anda sebagai kurir. Tidak tampil di card, tidak ikut
                ekspor CSV, dan tidak ditampilkan ke penerima.{' '}
                <span aria-label={`${privateNote.length} dari ${PRIVATE_NOTE_MAX} karakter`}>
                  {privateNote.length}/{PRIVATE_NOTE_MAX} karakter
                </span>
              </p>
              <div className="private-note-actions">
                {noteDirty ? (
                  <span className="field-hint note-unsaved" role="status">
                    Belum tersimpan. Tersimpan otomatis saat keluar dari
                    kolom ini.
                  </span>
                ) : noteSaved ? (
                  <span className="field-hint" role="status">
                    Catatan tersimpan.
                  </span>
                ) : null}
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  onClick={savePrivateNote}
                  disabled={!noteDirty}
                >
                  <Icon name="check" size={15} />
                  Simpan catatan
                </button>
              </div>
            </div>
          </>
        )}

        <div className="detail-actions sticky-actions">
          <button
            type="button"
            className="btn btn--accent"
            onClick={() =>
              onStartNavigation?.(recipient, todayOrders[0] || null)
            }
          >
            <Icon name="navigation" size={17} />
            {todayOrders.length ? 'Mulai navigasi' : 'Navigasi ke penerima'}
          </button>
          {todayOrder && isActiveDelivery(todayOrder) ? (
            <button
              type="button"
              className="btn btn--danger-ghost"
              onClick={() => setRemoveConfirmOpen(true)}
            >
              <Icon name="close" size={17} strokeWidth={2.4} />
              Hapus dari daftar hari ini
            </button>
          ) : (
            <button
              type="button"
              className="btn btn--dark"
              onClick={() => onEnsure(recipient)}
              disabled={Boolean(todayOrder)}
            >
              <Icon name={todayOrder ? 'check' : 'plus'} size={17} strokeWidth={2.4} />
              {todayOrder ? 'Sudah masuk daftar hari ini' : 'Masukkan ke daftar antar hari ini'}
            </button>
          )}
        </div>

        <div className="detail-actions">
          {tel ? (
            <a className="btn btn--ghost btn--sm" href={tel}>
              <Icon name="phone" size={15} />
              Telepon
            </a>
          ) : null}
          {wa ? (
            <a
              className="btn btn--ghost btn--sm"
              href={wa}
              target="_blank"
              rel="noreferrer"
            >
              <Icon name="message" size={15} />
              WhatsApp
            </a>
          ) : null}
          {!delivery && allowHistory ? (
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={() => setHistoryOpen(true)}
            >
              <Icon name="clock" size={15} />
              Riwayat{orders.length ? ` (${orders.length})` : ''}
            </button>
          ) : null}
          <a
            className="btn btn--ghost btn--sm"
            href={googleMapsNavigateUrl(recipient)}
            target="_blank"
            rel="noreferrer"
          >
            <Icon name="map" size={15} />
            Google Maps (cadangan)
          </a>
        </div>

{phoneIssue(recipient.phone, tel, wa) ? (
          <p className="field-hint phone-issue" role="status">
            {phoneIssue(recipient.phone, tel, wa)}
          </p>
        ) : null}

        {!delivery ? (
          <div className="detail-footer">
            <button type="button" className="btn btn--ghost" onClick={() => onShowOnMap(recipient)}>
              <Icon name="map" size={17} />
              Lihat di peta
            </button>
            <button type="button" className="btn btn--ghost" onClick={() => onEdit(recipient)}>
              <Icon name="edit" size={17} />
              Ubah
            </button>
            <button
              type="button"
              className="btn btn--ghost"
              onClick={handleArchiveToggle}
            >
              <Icon name={archived ? 'refresh' : 'archive'} size={17} />
              {archived ? 'Pulihkan' : 'Arsipkan'}
            </button>
            <button
              type="button"
              className="btn btn--danger-ghost"
              onClick={() => {
                if (
                  window.confirm(
                    `Hapus data penerima "${recipient.name}"? Galeri foto, catatan pribadi, dan penilaian ikut hilang. Paket lama tetap ada tanpa tautan penerima.`,
                  )
                ) {
                  onDelete(recipient.id)
                }
              }}
            >
              <Icon name="trash" size={17} />
              Hapus
            </button>
          </div>
        ) : null}
      </div>
      <ConfirmDialog
        open={removeConfirmOpen}
        title="Hapus dari daftar hari ini?"
        message={
          todayOrder
            ? `Paket ${recipient.name} hari ini akan dihapus dari daftar antar. Data penerima, pin, foto, dan riwayat lama tetap tersimpan. Setelah dihapus masih ada tombol Urungkan.`
            : ''
        }
        primaryLabel="Tetap di daftar hari ini"
        onPrimary={() => setRemoveConfirmOpen(false)}
        secondaryLabel="Hapus dari daftar hari ini"
        secondaryDanger
        onSecondary={() => {
          setRemoveConfirmOpen(false)
          if (todayOrder) onCancelDelivery(todayOrder)
        }}
      />
    </Sheet>
  )
}
