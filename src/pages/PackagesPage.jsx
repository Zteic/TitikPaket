import { useMemo, useState } from 'react'
import PackageCard from '../components/PackageCard'
import Icon from '../components/Icon'
import { usePackages } from '../context/packagesContext'
import { useToast } from '../context/toastContext'
import { STATUS, STATUS_ORDER } from '../lib/constants'
import { isActiveDelivery, orderDeliveries } from '../lib/geo'
import { searchPackages } from '../lib/search'
import { formatScheduleDate, todayKey, tomorrowKey } from '../lib/schedule'
import { summarizeCod } from '../lib/reporting'
import { aggregateRatingsByRecipient } from '../lib/rating'
import { formatRupiah } from '../lib/utils'

export default function PackagesPage({ onOpenDetail, datePreset, onOpenLabelScan, onAddManual }) {
  const {
    packages,
    recipients,
    myPos,
    settings,
    setDeliverySequence,
    resetDeliverySequence,
    setDeliveryOrders,
  } = usePackages()
  const { notify } = useToast()
  const presetDate = datePreset?.date || null
  const [statusFilter, setStatusFilter] = useState('all')
  const [dateFilter, setDateFilter] = useState(presetDate ? 'custom' : 'today')
  const [customDate, setCustomDate] = useState(presetDate || todayKey())
  const [query, setQuery] = useState('')
  const [appliedPresetTs, setAppliedPresetTs] = useState(datePreset?.ts || null)
  // Preset dari Dashboard: tanggal dan, bila ada, filter status yang
  // sesuai dengan statistik atau COD yang diketuk. Pencarian yang
  // sedang dipakai tidak direset. Penyesuaian state saat render pola
  // resmi React untuk prop yang berubah.
  if (datePreset?.date && appliedPresetTs !== datePreset.ts) {
    setAppliedPresetTs(datePreset.ts)
    setCustomDate(datePreset.date)
    setDateFilter(datePreset.date === todayKey() ? 'today' : 'custom')
    if (datePreset.status) setStatusFilter(datePreset.status)
  }

  const aggregates = useMemo(
    () => aggregateRatingsByRecipient(recipients, packages),
    [recipients, packages],
  )
  const today = todayKey()
  const origin = settings.startPoint || myPos || null
  const selectedDateKey =
    dateFilter === 'all'
      ? null
      : dateFilter === 'today'
        ? today
        : dateFilter === 'tomorrow'
          ? tomorrowKey()
          : customDate

  const activeForDate = useMemo(
    () =>
      selectedDateKey
        ? packages.filter(
            (pkg) =>
              pkg.deliveryDate === selectedDateKey && isActiveDelivery(pkg),
          )
        : [],
    [packages, selectedDateKey],
  )

  const orderedForDate = useMemo(
    () => orderDeliveries(activeForDate, origin),
    [activeForDate, origin],
  )

  const orderIndex = useMemo(
    () => new Map(orderedForDate.map((pkg, index) => [pkg.id, index + 1])),
    [orderedForDate],
  )

  const hasManualOrder = orderedForDate.some(
    (pkg) => Number.isFinite(pkg.deliveryOrder) && pkg.deliveryOrder > 0,
  )

  const moveDelivery = (id, delta) => {
    const list = orderedForDate.map((pkg) => pkg.id)
    const index = list.indexOf(id)
    const target = index + delta
    if (index < 0 || target < 0 || target >= list.length) return
    const current = list[index]
    list[index] = list[target]
    list[target] = current
    setDeliverySequence(list)
  }

  const resetOrder = () => {
    const previousOrders = Object.fromEntries(
      activeForDate.map((pkg) => [pkg.id, pkg.deliveryOrder]),
    )
    resetDeliverySequence(activeForDate.map((pkg) => pkg.id))
    notify('Urutan antar direset ke urutan otomatis.', 'default', {
      label: 'Urungkan',
      onClick: () => setDeliveryOrders(previousOrders),
    })
  }

  const dateFiltered = useMemo(() => {
    if (!selectedDateKey) return packages
    return packages.filter((pkg) => pkg.deliveryDate === selectedDateKey)
  }, [packages, selectedDateKey])

  const counts = useMemo(() => {
    const result = { all: dateFiltered.length }
    STATUS_ORDER.forEach((key) => {
      result[key] = dateFiltered.filter((pkg) => pkg.status === key).length
    })
    return result
  }, [dateFiltered])

  const dailySummary = useMemo(() => {
    const delivered = counts.delivered || 0
    const failed = counts.failed || 0
    const returned = counts.returned || 0
    const active = (counts.pending || 0) + (counts.delivering || 0)
    const total = counts.all || 0
    const processed = delivered + failed + returned
    const quantity = dateFiltered.reduce(
      (sum, pkg) => sum + (pkg.quantity || 0),
      0,
    )
    const cod = summarizeCod(dateFiltered)
    return {
      cod,
      total,
      delivered,
      failed,
      returned,
      active,
      processed,
      quantity,
      progress: total ? Math.round((processed / total) * 100) : 0,
    }
  }, [counts, dateFiltered])

  const summaryLabel =
    dateFilter === 'today'
      ? 'Ringkasan hari ini'
      : dateFilter === 'tomorrow'
        ? 'Ringkasan besok'
        : selectedDateKey
          ? `Ringkasan ${formatScheduleDate(selectedDateKey)}`
          : 'Ringkasan'

  const visible = useMemo(() => {
    const list = searchPackages(dateFiltered, query, statusFilter)
    return [...list].sort((a, b) => {
      const activeA = isActiveDelivery(a)
      const activeB = isActiveDelivery(b)
      if (activeA !== activeB) return activeA ? -1 : 1

      if (activeA) {
        const rankA = orderIndex.get(a.id) ?? Infinity
        const rankB = orderIndex.get(b.id) ?? Infinity
        if (rankA !== rankB) return rankA - rankB
      }

      const statusA = STATUS_ORDER.indexOf(a.status)
      const statusB = STATUS_ORDER.indexOf(b.status)
      if (statusA !== statusB) return statusA - statusB
      return b.updatedAt - a.updatedAt
    })
  }, [dateFiltered, orderIndex, query, statusFilter])

  const hasExtraFilter = query.trim().length > 0 || statusFilter !== 'all'
  const emptyLabel =
    dateFilter === 'today'
      ? 'Belum ada paket untuk hari ini'
      : dateFilter === 'tomorrow'
        ? 'Belum ada paket untuk besok'
        : dateFilter === 'custom'
          ? 'Belum ada paket pada tanggal itu'
          : 'Belum ada paket'

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Daftar paket</h1>
          <p className="page-sub">Kelola pengantaran dan urutan antar.</p>
        </div>
        <div className="page-actions">
          <button
            type="button"
            className="btn btn--dark btn--sm"
            onClick={onAddManual}
          >
            <Icon name="plus" size={16} strokeWidth={2.4} />
            Tambah paket manual
          </button>
          <button
            type="button"
            className="btn btn--accent btn--sm"
            onClick={onOpenLabelScan}
          >
            <Icon name="camera" size={16} />
            Foto resi
          </button>
        </div>
      </div>

      <div className="search-box">
        <Icon name="search" size={19} />
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Cari nama, telepon, alamat paket"
          aria-label="Cari paket"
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

      <p className="scope-note" role="status">
        {dateFilter === 'all'
          ? 'Pencarian mencakup semua tanggal.'
          : `Pencarian hanya di tanggal terpilih (${dateFilter === 'today' ? 'hari ini' : dateFilter === 'tomorrow' ? 'besok' : formatScheduleDate(customDate)}), bukan semua tanggal.`}
        {dateFilter !== 'all' ? (
          <button
            type="button"
            className="link-btn"
            onClick={() => setDateFilter('all')}
          >
            Cari semua tanggal
          </button>
        ) : null}
      </p>

      <div className="chips" role="tablist" aria-label="Filter tanggal antar">
        <button
          type="button"
          className={`chip ${dateFilter === 'all' ? 'is-active' : ''}`}
          onClick={() => setDateFilter('all')}
        >
          Semua tanggal
        </button>
        <button
          type="button"
          className={`chip ${dateFilter === 'today' ? 'is-active' : ''}`}
          onClick={() => setDateFilter('today')}
        >
          Hari ini
        </button>
        <button
          type="button"
          className={`chip ${dateFilter === 'tomorrow' ? 'is-active' : ''}`}
          onClick={() => setDateFilter('tomorrow')}
        >
          Besok
        </button>
        <label className={`chip chip-date ${dateFilter === 'custom' ? 'is-active' : ''}`}>
          <Icon name="calendar" size={14} />
          <input
            type="date"
            value={customDate}
            onChange={(event) => {
              setCustomDate(event.target.value)
              setDateFilter('custom')
            }}
            aria-label="Pilih tanggal lain"
          />
        </label>
      </div>

      {selectedDateKey && dailySummary.total > 0 ? (
        <section className="daily-summary" aria-label="Ringkasan harian">
          <p className="scope-note scope-note--summary">
            Ringkasan seluruh paket pada tanggal ini, bukan hasil pencarian
            atau filter status di bawah.
          </p>
          <div className="daily-summary-head">
            <div>
              <span className="daily-summary-label">{summaryLabel}</span>
              <strong>
                {dailySummary.processed} dari {dailySummary.total} pengantaran
                diproses
              </strong>
            </div>
            <span className="daily-summary-percent">
              {dailySummary.progress}%
            </span>
          </div>
          <div
            className="daily-progress"
            role="progressbar"
            aria-valuemin="0"
            aria-valuemax="100"
            aria-valuenow={dailySummary.progress}
            aria-label="Progres pengantaran"
          >
            <span style={{ width: `${dailySummary.progress}%` }} />
          </div>
          <div className="daily-summary-stats">
            <span>
              <strong>{dailySummary.active}</strong> aktif
            </span>
            <span>
              <strong>{dailySummary.delivered}</strong> terkirim
            </span>
            <span>
              <strong>{dailySummary.failed}</strong> gagal
            </span>
            <span>
              <strong>{dailySummary.returned}</strong> retur
            </span>
            <span>
              <strong>{dailySummary.quantity}</strong> paket
            </span>
          </div>
          {dailySummary.cod.codStops > 0 ? (
            <div className="daily-cod" aria-label="Ringkasan COD">
              <span className="daily-cod-item">
                <Icon name="wallet" size={15} />
                COD terkumpul
                <strong>{formatRupiah(dailySummary.cod.collected)}</strong>
              </span>
              <span className="daily-cod-item">
                Belum terkumpul
                <strong>{formatRupiah(dailySummary.cod.outstanding)}</strong>
              </span>
              {dailySummary.cod.excluded > 0 ? (
                <span className="daily-cod-item">
                  Gagal atau retur, tidak ditagih
                  <strong>{formatRupiah(dailySummary.cod.excluded)}</strong>
                </span>
              ) : null}
              <span className="daily-cod-item">
                Total COD tercatat
                <strong>{formatRupiah(dailySummary.cod.totalAll)}</strong>
              </span>
            </div>
          ) : null}
        </section>
      ) : null}

      {statusFilter === 'active' || statusFilter === 'problem' ? (
        <p className="scope-note" role="status">
          {statusFilter === 'active'
            ? 'Menampilkan paket aktif dari Dashboard: Belum diantar dan Sedang diantar.'
            : 'Menampilkan paket bermasalah dari Dashboard: Gagal antar dan Retur ke penjual.'}
          <button
            type="button"
            className="link-btn"
            onClick={() => setStatusFilter('all')}
          >
            Semua status
          </button>
        </p>
      ) : null}

      <div className="chips" role="tablist" aria-label="Filter status paket">
        <button
          type="button"
          className={`chip ${statusFilter === 'all' ? 'is-active' : ''}`}
          onClick={() => setStatusFilter('all')}
        >
          Semua status
          <span className="chip-count">{counts.all}</span>
        </button>
        {STATUS_ORDER.map((key) => (
          <button
            key={key}
            type="button"
            className={`chip ${statusFilter === key ? 'is-active' : ''}`}
            onClick={() => setStatusFilter(key)}
          >
            <span className="chip-dot" style={{ background: STATUS[key].color }} />
            {STATUS[key].short}
            <span className="chip-count">{counts[key]}</span>
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <div className="empty-state">
          <span className="empty-icon">
            <Icon name="package" size={30} />
          </span>
          <h2>{hasExtraFilter ? 'Tidak ada paket yang cocok' : emptyLabel}</h2>
          <p>
            {hasExtraFilter
              ? 'Coba hapus kata kunci atau pilih status lain.'
              : packages.length === 0
                ? 'Tekan Tambah paket manual untuk isi tanpa foto, atau Foto resi untuk membaca label paket.'
                : 'Paket dari penerima yang dipilih akan muncul di sini sesuai tanggal antar.'}
          </p>
{hasExtraFilter ? (
            <button
              type="button"
              className="btn btn--ghost"
              onClick={() => {
                setQuery('')
                setStatusFilter('all')
                setDateFilter('all')
              }}
            >
              Tampilkan semua paket
            </button>
          ) : (
            <div className="btn-row empty-actions">
              <button
                type="button"
                className="btn btn--dark"
                onClick={onAddManual}
              >
                <Icon name="plus" size={16} strokeWidth={2.4} />
                Tambah paket manual
              </button>
              <button
                type="button"
                className="btn btn--accent"
                onClick={onOpenLabelScan}
              >
                <Icon name="camera" size={16} />
                Foto resi
              </button>
            </div>
          )}
        </div>
      ) : (
        <>
          {selectedDateKey &&
          activeForDate.length > 1 &&
          visible.some((pkg) => orderIndex.has(pkg.id)) ? (
            <p className="order-hint">
              <Icon name="route" size={14} />
              Atur urutan antar dengan tombol panah pada kartu.
              {hasManualOrder ? (
                <button
                  type="button"
                  className="link-btn order-reset"
                  onClick={resetOrder}
                >
                  Reset urutan
                </button>
              ) : null}
            </p>
          ) : null}
          <div className="pkg-list">
            {visible.map((pkg) => {
              const orderNumber = orderIndex.get(pkg.id) || null
              return (
                <PackageCard
                  key={pkg.id}
                  pkg={pkg}
                  aggregate={
                    pkg.recipientId ? aggregates.get(pkg.recipientId) : null
                  }
                  myPos={myPos}
                  onOpen={onOpenDetail}
                  orderNumber={orderNumber}
                  canMoveUp={Boolean(orderNumber && orderNumber > 1)}
                  canMoveDown={Boolean(
                    orderNumber && orderNumber < orderedForDate.length,
                  )}
                  onMoveUp={() => moveDelivery(pkg.id, -1)}
                  onMoveDown={() => moveDelivery(pkg.id, 1)}
                />
              )
            })}
          </div>
        </>
      )}
    </div>
  )
}
