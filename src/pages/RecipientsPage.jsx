import { useMemo, useState } from 'react'
import RecipientCard from '../components/RecipientCard'
import Icon from '../components/Icon'
import { usePackages } from '../context/packagesContext'
import { useToast } from '../context/toastContext'
import { distanceMeters } from '../lib/geo'
import { searchRecipients } from '../lib/search'
import { todayKey } from '../lib/schedule'

export default function RecipientsPage({
  onOpenDetail,
  onEnsureDeliveries,
  onOpenLabelScan,
}) {
  const { recipients, packages, myPos, locate, locating } = usePackages()
  const { notify } = useToast()
  const [query, setQuery] = useState('')
  const [selectedIds, setSelectedIds] = useState([])
  const [selectionMode, setSelectionMode] = useState(false)
  const [sortMode, setSortMode] = useState('name')
  const [listFilter, setListFilter] = useState('all')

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

  const counts = useMemo(() => {
    const active = recipients.filter((recipient) => !recipient.archivedAt).length
    return { all: active, arsip: recipients.length - active }
  }, [recipients])

  const visible = useMemo(() => {
    const searched = searchRecipients(recipients, query)
    const list =
      listFilter === 'arsip'
        ? searched.filter((recipient) => recipient.archivedAt)
        : searched.filter((recipient) => !recipient.archivedAt)
    if (sortMode === 'distance' && myPos) {
      return [...list].sort(
        (a, b) =>
          distanceMeters(myPos, a) - distanceMeters(myPos, b) ||
          a.name.localeCompare(b.name, 'id'),
      )
    }
    return [...list].sort((a, b) => a.name.localeCompare(b.name, 'id'))
  }, [recipients, query, listFilter, sortMode, myPos])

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

  const handleEnsureSelected = () => {
    if (!selectedRecipients.length) return
    onEnsureDeliveries(selectedRecipients)
    setSelectedIds([])
    setSelectionMode(false)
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
            {counts.all} penerima aktif
            {counts.arsip ? ` • ${counts.arsip} diarsipkan` : ''}
          </p>
        </div>
        <div className="page-actions">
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
            onClick={() => setQuery('')}
            aria-label="Hapus kata kunci"
          >
            <Icon name="close" size={17} />
          </button>
        ) : null}
      </div>

      <div className="chips" role="group" aria-label="Filter daftar penerima">
        <button
          type="button"
          className={`chip ${listFilter === 'all' ? 'is-active' : ''}`}
          aria-pressed={listFilter === 'all'}
          onClick={() => setListFilter('all')}
        >
          Semua
          <span className="chip-count">{counts.all}</span>
        </button>
        <button
          type="button"
          className={`chip ${listFilter === 'arsip' ? 'is-active' : ''}`}
          aria-pressed={listFilter === 'arsip'}
          onClick={() => setListFilter('arsip')}
        >
          <Icon name="archive" size={14} />
          Arsip
          <span className="chip-count">{counts.arsip}</span>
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
              ? 'Tap peta untuk menyimpan pin penerima pertama, lalu data akan muncul di sini.'
              : listFilter === 'arsip'
                ? 'Belum ada penerima yang diarsipkan.'
                : 'Coba kata kunci lain atau potongan nomor telepon.'}
          </p>
        </div>
      ) : (
        <div className="pkg-list">
          {visible.map((recipient) => {
            const stats = statsMap.get(recipient.id) || { orders: 0, last: null, todayOrder: null }
            return (
              <RecipientCard
                key={recipient.id}
                recipient={recipient}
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
            Antar paket
          </button>
        </div>
      ) : null}
    </div>
  )
}
