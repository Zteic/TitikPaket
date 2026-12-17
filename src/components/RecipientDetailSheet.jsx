import { useEffect, useState } from 'react'
import Sheet from './Sheet'
import Icon from './Icon'
import StatusBadge from './StatusBadge'
import RatingControl from './RatingControl'
import { STATUS, STATUS_ORDER } from '../lib/constants'
import { distanceMeters, formatDistance, googleMapsNavigateUrl, isActiveDelivery } from '../lib/geo'
import { loadRecipientPhoto } from '../lib/proofs'
import { formatScheduleDate, todayKey } from '../lib/schedule'
import { formatDate, telLink, waLink } from '../lib/utils'
import { PRIVATE_NOTE_MAX } from '../lib/storage'

export default function RecipientDetailSheet({
  recipient,
  orders,
  open,
  onClose,
  onEdit,
  onDelete,
  onEnsure,
  onCancelDelivery,
  onShowOnMap,
  onOpenOrder,
  onRate,
  onUpdate,
  myPos,
}) {
  const [historyStatus, setHistoryStatus] = useState('all')
  const [historyDate, setHistoryDate] = useState('')
  const [photoUrl, setPhotoUrl] = useState('')
  const [privateNote, setPrivateNote] = useState(recipient?.privateNote || '')
  const [noteSaved, setNoteSaved] = useState(false)
  const recipientId = recipient?.id

  useEffect(() => {
    let active = true
    let objectUrl = ''
    if (!recipientId) return () => {}
    loadRecipientPhoto(recipientId)
      .then((blob) => {
        if (!active || !blob) return
        objectUrl = URL.createObjectURL(blob)
        setPhotoUrl(objectUrl)
      })
      .catch(() => {})
    return () => {
      active = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [recipientId])

  if (!recipient) return null

  const today = todayKey()
  const todayOrder = orders.find(
    (pkg) =>
      pkg.deliveryDate === today &&
      pkg.status !== 'failed' &&
      pkg.status !== 'returned',
  )
  const distance = myPos ? distanceMeters(myPos, recipient) : null
  const tel = telLink(recipient.phone)
  const wa = waLink(recipient.phone)
  const sorted = [...orders].sort(
    (a, b) =>
      b.deliveryDate.localeCompare(a.deliveryDate) || b.createdAt - a.createdAt,
  )
  const totalPackages = orders.reduce((total, pkg) => total + pkg.quantity, 0)
  const delivered = orders.filter((pkg) => pkg.status === 'delivered').length
  const isRegular = delivered >= 3
  const filteredHistory = sorted.filter(
    (pkg) =>
      (historyStatus === 'all' || pkg.status === historyStatus) &&
      (!historyDate || pkg.deliveryDate === historyDate),
  )
  const historyFiltered = historyStatus !== 'all' || Boolean(historyDate)
  const archived = Boolean(recipient.archivedAt)
  const noteDirty = privateNote.trim() !== (recipient.privateNote || '')

  const savePrivateNote = () => {
    if (!noteDirty || !onUpdate) return
    onUpdate(recipient.id, { privateNote: privateNote.trim() })
    setNoteSaved(true)
  }

  return (
    <Sheet open={open} title="Data penerima" onClose={onClose}>
      <div className="detail">
        <div className="detail-head">
          <div className="detail-head-main">
            <div className="detail-title-row">
              <h3>{recipient.name}</h3>
              {isRegular ? (
                <span className="repeat-badge">
                  <Icon name="refresh" size={12} />
                  Pelanggan tetap
                </span>
              ) : null}
            </div>
            <p className="detail-sub">
              {recipient.phone || 'Tanpa nomor telepon'}
              {distance !== null ? ` • ${formatDistance(distance)} dari lokasi Anda` : ''}
            </p>
          </div>
          {todayOrder ? <StatusBadge status={todayOrder.status} short /> : null}
        </div>

        {archived ? (
          <p className="archived-banner" role="status">
            <Icon name="archive" size={16} />
            <span>
              Penerima ini diarsipkan
              {recipient.archivedAt
                ? ` sejak ${formatDate(recipient.archivedAt)}`
                : ''}
              . Riwayat, rating, dan catatan pribadi tetap tersimpan.
            </span>
          </p>
        ) : null}

        {photoUrl ? (
          <img
            className="recipient-photo"
            src={photoUrl}
            alt={`Foto rumah atau penerima ${recipient.name}`}
          />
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
          <p className="mono">
            {recipient.lat.toFixed(6)}, {recipient.lng.toFixed(6)}
          </p>
        </div>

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

        <RatingControl recipient={recipient} onRate={onRate} />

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
            ekspor CSV, dan tidak ditampilkan ke penerima.
          </p>
          <div className="private-note-actions">
            {noteSaved && !noteDirty ? (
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

        <div className="detail-actions">
          <a
            className="btn btn--accent"
            href={googleMapsNavigateUrl(recipient)}
            target="_blank"
            rel="noreferrer"
          >
            <Icon name="navigation" size={17} />
            Navigasi
          </a>
          {todayOrder && isActiveDelivery(todayOrder) ? (
            <button
              type="button"
              className="btn btn--danger-ghost"
              onClick={() => onCancelDelivery(todayOrder)}
            >
              <Icon name="close" size={17} strokeWidth={2.4} />
              Batal kirim
            </button>
          ) : (
            <button
              type="button"
              className="btn btn--dark"
              onClick={() => onEnsure(recipient)}
              disabled={Boolean(todayOrder)}
            >
              <Icon name={todayOrder ? 'check' : 'plus'} size={17} strokeWidth={2.4} />
              {todayOrder ? 'Sudah diantar hari ini' : 'Antar paket'}
            </button>
          )}
        </div>

        {tel || wa ? (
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
          </div>
        ) : null}

        <div className="divider" />

        <h4 className="history-title">Riwayat pesanan</h4>
        {sorted.length === 0 ? (
          <p className="empty-inline">
            Belum ada pesanan. Gunakan tombol Antar paket untuk membuat
            pengantaran hari ini.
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
                {filteredHistory.map((pkg) => (
                  <button
                    key={pkg.id}
                    type="button"
                    className="history-item"
                    onClick={() => onOpenOrder(pkg)}
                  >
                    <span className="history-date">
                      <Icon name="calendar" size={14} />
                      {formatScheduleDate(pkg.deliveryDate)}
                    </span>
                    <span className="history-main">
                      {pkg.quantity} paket
                      {isActiveDelivery(pkg) ? '' : ' • selesai'}
                    </span>
                    <StatusBadge status={pkg.status} short />
                  </button>
                ))}
              </div>
            )}
          </>
        )}

        <div className="detail-footer">
          <button type="button" className="btn btn--ghost" onClick={onShowOnMap}>
            <Icon name="map" size={17} />
            Lihat di peta
          </button>
          <button type="button" className="btn btn--ghost" onClick={() => onEdit(recipient)}>
            <Icon name="edit" size={17} />
            Ubah
          </button>
          {archived ? (
            <button
              type="button"
              className="btn btn--ghost"
              onClick={() => onUpdate?.(recipient.id, { archivedAt: null })}
            >
              <Icon name="refresh" size={17} />
              Pulihkan
            </button>
          ) : (
            <button
              type="button"
              className="btn btn--ghost"
              onClick={() => {
                if (
                  window.confirm(
                    `Arsipkan "${recipient.name}"? Penerima disembunyikan dari daftar utama, riwayat tetap tersimpan dan bisa dipulihkan.`,
                  )
                ) {
                  onUpdate?.(recipient.id, { archivedAt: Date.now() })
                }
              }}
            >
              <Icon name="archive" size={17} />
              Arsipkan
            </button>
          )}
          <button
            type="button"
            className="btn btn--danger-ghost"
            onClick={() => {
              if (
                window.confirm(
                  `Hapus data penerima "${recipient.name}"? Riwayat paket tetap tersimpan.`,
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
      </div>
    </Sheet>
  )
}
