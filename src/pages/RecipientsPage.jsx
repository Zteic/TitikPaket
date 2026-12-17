import { useMemo, useState } from 'react'
import RecipientCard from '../components/RecipientCard'
import Icon from '../components/Icon'
import { usePackages } from '../context/packagesContext'
import { useToast } from '../context/toastContext'
import { RECIPIENT_RATING_ORDER, RECIPIENT_RATINGS } from '../lib/constants'
import { aggregateRatingsByRecipient } from '../lib/rating'
import { distanceMeters } from '../lib/geo'
import { searchRecipients } from '../lib/search'
import { todayKey } from '../lib/schedule'
import { hiddenSelectedRecipients } from '../lib/uxRilis2'
import { positionAgeLabel } from '../lib/uxRilis3'

export default function RecipientsPage({
  onOpenDetail,
  onEnsureDeliveries,
  onOpenLabelScan,
  onAddRecipient,
}) {
  const { recipients, packages, myPos, locate, locating } = usePackages()
  const { notify } = useToast()
  const [query, setQuery] = useState('')
  const [selectedIds, setSelectedIds] = useState([])
  const [selectionMode, setSelectionMode] = useState(false)
  const [sortMode, setSortMode] = useState('name')
  const [ratingFilter, setRatingFilter] = useState('all')
  const [searchAll, setSearchAll] = useState(false)

  const statsMap = useMemo(() => {
    const map = new Map()
    const today = todayKey()
    packages.forEach((pkg) => {
      if (!pkg.recipientId) return
      const stats = map.get(pkg.recipientId) || {
        orders: 0,
        last: null,
        todayOrder: null,
      }
      stats.orders += 1
      if (
        !stats.last ||
        pkg.deliveryDate > stats.last.deliveryDate ||
        (pkg.deliveryDate === stats.last.deliveryDate &&
          pkg.createdAt > stats.last.createdAt)
      ) {
        stats.last = pkg
      }
      if (
        !stats.todayOrder &&
        pkg.deliveryDate === today &&
        pkg.status !== 'failed' &&
        pkg.status !== 'returned'
      ) {
        stats.todayOrder = pkg
      }
      map.set(pkg.recipientId, stats)
    })
    return map
  }, [packages])

  const aggregates = useMemo(
    () => aggregateRatingsByRecipient(recipients, packages),
    [recipients, packages],
  )

  const ratingCounts = useMemo(() => {
    const active = recipients.filter((recipient) => !recipient.archivedAt)
    const counts = {
      all: active.length,
      belum: 0,
      arsip: recipients.length - active.length,
    }
    RECIPIENT_RATING_ORDER.forEach((key) => {
      counts[key] = 0
    })
    active.forEach((recipient) => {
      const key = aggregates.get(recipient.id)?.key || 'belum'
      if (RECIPIENT_RATINGS[key]) counts[key] += 1
      else counts.belum += 1
    })
    return counts
  }, [recipients, aggregates])

  const visible = useMemo(() => {
    const searched = searchRecipients(recipients, query)
    const list = searchAll
      ? searched
      : ratingFilter === 'arsip'
        ? searched.filter((recipient) => recipient.archivedAt)
        : searched.filter(
            (recipient) =>
              !recipient.archivedAt &&
              (ratingFilter === 'all' ||
                (ratingFilter === 'belum'
                  ? aggregates.get(recipient.id)?.key === 'belum'
                  : aggregates.get(recipient.id)?.key === ratingFilter)),
          )
    if (sortMode === 'distance' && myPos) {
      return [...list].sort(
        (a, b) =>
          distanceMeters(myPos, a) - distanceMeters(myPos, b) ||
          a.name.localeCompare(b.name, 'id'),
      )
    }
    return [...list].sort((a, b) => a.name.localeCompare(b.name, 'id'))
  }, [recipients, query, ratingFilter, searchAll, sortMode, myPos, aggregates])

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds])
  const selectedRecipients = useMemo(
    () => recipients.filter((recipient) => selectedSet.has(recipient.id)),
    [recipients, selectedSet],
  )
  const allVisibleSelected =
    visible.length > 0 && visible.every((recipient) => selectedSet.has(recipient.id))

  const toggleSelect = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((value) => value !== id) : [...prev, id],
    )
  }

  const toggleSelectAll = () => {
    if (allVisibleSelected) {
      setSelectedIds((prev) =>
        prev.filter((id) => !visible.some((recipient) => recipient.id === id)),
      )
      return
    }
    setSelectedIds((prev) => [
      ...new Set([...prev, ...visible.map((recipient) => recipient.id)]),
    ])
  }

  const hiddenSelected = hiddenSelectedRecipients(
    recipients,
    selectedIds,
    visible.map((recipient) => recipient.id),
  )

  const handleEnsureSelected = () => {
    if (!selectedRecipients.length) return
    onEnsureDeliveries(selectedRecipients, {
      hiddenNames: hiddenSelected.map((recipient) => recipient.name),
      onDone: () => {
        setSelectedIds([])
        setSelectionMode(false)
      },
    })
  }

  const cancelSelection = () => {
    setSelectedIds([])
    setSelectionMode(false)
  }

  const handleToggleSort = async () => {
    if (sortMode === 'distance') {
      setSortMode('name')
      return
    }
    if (myPos) {
      setSortMode('distance')
      notify('Urutan diubah ke penerima terdekat.')
      return
    }
    try {
      await locate()
      setSortMode('distance')
      notify('Urutan diubah ke penerima terdekat.')
    } catch (error) {
      notify(error.message || 'Gagal mengambil lokasi.', 'error')
    }
  }

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Data penerima</h1>
          <p className="page-sub">
            {ratingCounts.all} penerima aktif
            {ratingCounts.arsip ? ` • ${ratingCounts.arsip} diarsipkan` : ''}
          </p>
        </div>
        <div className="page-actions">
          <button
            type="button"
            className="btn btn--dark btn--sm"
            onClick={onAddRecipient}
          >
            <Icon name="plus" size={16} strokeWidth={2.4} />
            Penerima baru
          </button>
          <button
            type="button"
            className="btn btn--accent btn--sm"
            onClick={onOpenLabelScan}
          >
            <Icon name="camera" size={16} />
            Foto resi
          </button>
          {selectionMode ? (
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={cancelSelection}
            >
              <Icon name="close" size={16} />
              Batal
            </button>
          ) : visible.length > 1 ? (
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={() => setSelectionMode(true)}
            >
              <Icon name="checkSquare" size={16} />
              Pilih
            </button>
          ) : null}
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={handleToggleSort}
            disabled={locating || recipients.length < 2}
            title={
              sortMode === 'distance'
                ? 'Kembalikan urutan A–Z'
                : 'Urutkan dari lokasi terdekat'
            }
          >
            <Icon name="sort" size={16} />
            {locating ? 'Mencari...' : sortMode === 'distance' ? 'A–Z' : 'Terdekat'}
          </button>
        </div>
      </div>

      {sortMode === 'distance' && myPos ? (
        <p className="scope-note" role="status">
          Urutan terdekat memakai {positionAgeLabel(myPos)}
          <button type="button" className="link-btn" onClick={handleToggleSort}>
            Kembali ke urutan A sampai Z
          </button>
        </p>
      ) : null}

      <div className="search-box">
        <Icon name="search" size={19} />
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Cari nama, nomor telepon, atau alamat"
          aria-label="Cari data penerima"
        />
        {query ? (
          <button
            type="button"
            className="icon-btn"
            onClick={() => { setQuery(''); setSearchAll(false) }}
            aria-label="Hapus kata kunci"
          >
            <Icon name="close" size={17} />
          </button>
        ) : null}
      </div>

      <p className="scope-note" role="status">
        {searchAll
          ? 'Pencarian mencakup semua penerima, termasuk yang diarsipkan.'
          : ratingFilter === 'arsip'
            ? 'Pencarian hanya di penerima yang diarsipkan.'
            : ratingFilter === 'all'
              ? 'Pencarian hanya di penerima aktif (chip Semua aktif), arsip tidak ikut.'
              : 'Pencarian hanya di filter penilaian yang aktif, arsip tidak ikut.'}
        {!searchAll ? (
          <button
            type="button"
            className="link-btn"
            onClick={() => setSearchAll(true)}
          >
            Cari semua termasuk arsip
          </button>
        ) : (
          <button
            type="button"
            className="link-btn"
            onClick={() => setSearchAll(false)}
          >
            Kembali ke filter aktif
          </button>
        )}
      </p>

      <div className="chips" role="group" aria-label="Filter penilaian penerima">
        <button
          type="button"
          className={`chip ${ratingFilter === 'all' ? 'is-active' : ''}`}
          aria-pressed={ratingFilter === 'all'}
          onClick={() => { setSearchAll(false); setRatingFilter('all') }}
        >
          Semua aktif
          <span className="chip-count">{ratingCounts.all}</span>
        </button>
        {RECIPIENT_RATING_ORDER.map((key) => (
          <button
            key={key}
            type="button"
            className={`chip ${ratingFilter === key ? 'is-active' : ''}`}
            aria-pressed={ratingFilter === key}
            onClick={() => { setSearchAll(false); setRatingFilter(key) }}
          >
            <span
              className="chip-dot"
              style={{ background: RECIPIENT_RATINGS[key].color }}
              aria-hidden="true"
            />
            {RECIPIENT_RATINGS[key].label}
            <span className="chip-count">{ratingCounts[key]}</span>
          </button>
        ))}
        <button
          type="button"
          className={`chip ${ratingFilter === 'belum' ? 'is-active' : ''}`}
          aria-pressed={ratingFilter === 'belum'}
          onClick={() => { setSearchAll(false); setRatingFilter('belum') }}
        >
          <span
            className="chip-dot"
            style={{ background: '#94a3b8' }}
            aria-hidden="true"
          />
          Belum dinilai
          <span className="chip-count">{ratingCounts.belum}</span>
        </button>
        <button
          type="button"
          className={`chip ${ratingFilter === 'arsip' ? 'is-active' : ''}`}
          aria-pressed={ratingFilter === 'arsip'}
          onClick={() => { setSearchAll(false); setRatingFilter('arsip') }}
        >
          <Icon name="archive" size={14} />
          Arsip
          <span className="chip-count">{ratingCounts.arsip}</span>
        </button>
      </div>

      {selectionMode && visible.length > 1 ? (
        <div className="select-all">
          <label className="check-wrap">
            <input
              type="checkbox"
              checked={allVisibleSelected}
              onChange={toggleSelectAll}
              aria-label="Pilih semua penerima yang tampil"
            />
          </label>
          <span>
            Pilih semua{query ? ' hasil pencarian' : ''} ({visible.length})
          </span>
        </div>
      ) : null}

{selectionMode ? (
        <p className="scope-note" role="status">
          Mode Pilih aktif: ketuk card penerima untuk memilih atau
          membatalkan pilihan.
        </p>
      ) : null}
      {selectionMode && hiddenSelected.length ? (
        <div className="save-warning" role="alert">
          <span>
            {hiddenSelected.length} penerima terpilih sedang tersembunyi oleh
            pencarian atau filter ({hiddenSelected.map((item) => item.name).join(', ')}).
            Mereka tetap ikut bila dilanjutkan.
          </span>
          <button
            type="button"
            className="link-btn"
            onClick={() =>
              setSelectedIds((prev) =>
                prev.filter(
                  (id) => !hiddenSelected.some((item) => item.id === id),
                ),
              )
            }
          >
            Bersihkan pilihan tersembunyi
          </button>
        </div>
      ) : null}

      {visible.length === 0 ? (
        <div className="empty-state">
          <span className="empty-icon">
            <Icon name="users" size={30} />
          </span>
          <h2>
            {recipients.length === 0 ? 'Belum ada data penerima' : 'Penerima tidak ditemukan'}
          </h2>
          <p>
            {recipients.length === 0
              ? 'Tekan Penerima baru untuk menyimpan data dan pin pertama, atau Foto resi untuk membuat paket sekaligus.'
              : ratingFilter === 'arsip'
                ? 'Belum ada penerima yang diarsipkan.'
                : ratingFilter !== 'all'
                  ? 'Tidak ada penerima dengan penilaian ini. Coba filter lain.'
                : 'Coba kata kunci lain atau potongan nomor telepon.'}
          </p>
          {recipients.length === 0 ? (
            <div className="btn-row empty-actions">
              <button type="button" className="btn btn--dark" onClick={onAddRecipient}>
                <Icon name="plus" size={16} strokeWidth={2.4} />
                Penerima baru
              </button>
              <button type="button" className="btn btn--accent" onClick={onOpenLabelScan}>
                <Icon name="camera" size={16} />
                Foto resi
              </button>
            </div>
          ) : !searchAll ? (
            <button
              type="button"
              className="btn btn--ghost"
              onClick={() => setSearchAll(true)}
            >
              Cari semua termasuk arsip
            </button>
          ) : null}
        </div>
      ) : (
        <div className="pkg-list">
          {visible.map((recipient) => {
            const stats = statsMap.get(recipient.id) || { orders: 0, last: null, todayOrder: null }
            return (
              <RecipientCard
                key={recipient.id}
                recipient={recipient}
                aggregate={aggregates.get(recipient.id)}
                stats={stats}
                todayOrder={stats.todayOrder}
                selected={selectedSet.has(recipient.id)}
                selectable={selectionMode}
                onToggleSelect={toggleSelect}
                onOpen={(item) => onOpenDetail(item.id, 'detail', true)}
              />
            )
          })}
        </div>
      )}

      {selectionMode && selectedIds.length > 0 ? (
        <div className="select-bar">
          <span className="select-count">
            <strong>{selectedIds.length}</strong> penerima dipilih
          </span>
          <button
            type="button"
            className="btn btn--accent btn--sm"
            onClick={handleEnsureSelected}
          >
            <Icon name="package" size={15} />
            Masukkan ke daftar antar hari ini
          </button>
        </div>
      ) : null}
    </div>
  )
}
