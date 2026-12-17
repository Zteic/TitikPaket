import { useMemo, useState } from 'react'
import Icon from '../components/Icon'
import { usePackages } from '../context/packagesContext'
import { useToast } from '../context/toastContext'
import { distanceMeters, formatDistance, isActiveDelivery, orderDeliveries } from '../lib/geo'
import { aggregateRatingsByRecipient } from '../lib/rating'
import {
  buildDeliveriesCsv,
  buildSevenDayReport,
  buildUpcomingSchedule,
  summarizeCod,
} from '../lib/reporting'
import { formatRupiah, telLink } from '../lib/utils'
import { formatScheduleDate, todayKey, tomorrowKey } from '../lib/schedule'
import { backupMeta, downloadBackupFile } from '../lib/storage'
import { backupStatusInfo, nextPackageReason } from '../lib/uxRilis3'

// Dashboard adalah ringkasan tindakan: langkah berikutnya dan yang
// butuh tindakan di atas, statistik dan laporan di bawah. Satu tombol
// aksen utama pada satu waktu supaya aksi berikutnya tidak kabur.
export default function DashboardPage({
  onOpenLabelScan,
  onAddManual,
  onOpenDate,
  onOpenPackageFilter,
  onOpenRoute,
  onOpenDetail,
  onStartNavigation,
}) {
  const {
    packages,
    recipients,
    settings,
    myPos,
    reschedulePackage,
    restorePackageSnapshot,
  } = usePackages()
  const { notify } = useToast()
  const [showAllFailed, setShowAllFailed] = useState(false)
  const [selectedDay, setSelectedDay] = useState(null)
  const [backupTick, setBackupTick] = useState(0)
  const today = todayKey()
  const report = useMemo(() => buildSevenDayReport(packages, today), [packages, today])
  const upcomingAll = useMemo(
    () => buildUpcomingSchedule(packages, today),
    [packages, today],
  )
  const upcoming = upcomingAll.slice(0, 5)
  // backupTick memaksa status dibaca ulang setelah backup dibuat di sini.
  const backup = backupStatusInfo(
    backupTick >= 0 ? backupMeta().lastExportedAt : 0,
  )

  const todayPackages = useMemo(
    () => packages.filter((pkg) => pkg.deliveryDate === today),
    [packages, today],
  )
  const todayCounts = useMemo(
    () => ({
      total: todayPackages.length,
      delivered: todayPackages.filter((pkg) => pkg.status === 'delivered').length,
      pending: todayPackages.filter((pkg) => pkg.status === 'pending').length,
      delivering: todayPackages.filter((pkg) => pkg.status === 'delivering').length,
      failed: todayPackages.filter(
        (pkg) => pkg.status === 'failed' || pkg.status === 'returned',
      ).length,
    }),
    [todayPackages],
  )
  const todayCod = useMemo(() => summarizeCod(todayPackages), [todayPackages])
  const origin = settings.startPoint || myPos || null
  const nextPackage = useMemo(() => {
    const activeToday = todayPackages.filter(isActiveDelivery)
    if (!activeToday.length) return null
    return orderDeliveries(activeToday, origin)[0] || activeToday[0]
  }, [todayPackages, origin])
  const nextDistance = nextPackage && origin ? distanceMeters(origin, nextPackage) : null
  const problematicToday = useMemo(() => {
    const aggregates = aggregateRatingsByRecipient(recipients, packages)
    const byId = new Map(recipients.map((item) => [item.id, item]))
    const found = new Map()
    todayPackages
      .filter(isActiveDelivery)
      .forEach((pkg) => {
        if (!pkg.recipientId) return
        if (aggregates.get(pkg.recipientId)?.rating !== 'bermasalah') return
        if (!found.has(pkg.recipientId)) {
          found.set(pkg.recipientId, {
            recipient: byId.get(pkg.recipientId) || null,
            pkg,
          })
        }
      })
    return [...found.values()]
  }, [recipients, packages, todayPackages])

  const failedUnscheduled = useMemo(
    () =>
      packages
        .filter((pkg) => pkg.status === 'failed')
        .sort((a, b) => a.deliveryDate.localeCompare(b.deliveryDate)),
    [packages],
  )
  const visibleFailed = showAllFailed
    ? failedUnscheduled
    : failedUnscheduled.slice(0, 5)
  const selectedDayData =
    report.days.find((day) => day.date === selectedDay) || null

  const openFilter = (status) => {
    if (onOpenPackageFilter) onOpenPackageFilter(today, status)
    else onOpenDate?.(today)
  }

  const handleBackup = () => {
    try {
      downloadBackupFile(packages, recipients)
      setBackupTick((value) => value + 1)
      notify(
        'File backup JSON dibuat dan unduhan dimulai. Periksa folder unduhan. Foto tidak ikut file backup.',
      )
    } catch {
      notify('Backup gagal dibuat. Data belum tercadangkan, coba lagi.', 'error')
    }
  }

  const handleDownloadCsv = () => {
    if (!packages.length) return
    const csv = buildDeliveriesCsv(packages)
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `titikpaket-laporan-${today}.csv`
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
    notify('Laporan CSV diunduh. CSV adalah laporan, bukan backup data.')
  }

  const addPackageRow = (
    <div className="btn-row dash-add-row">
      <button type="button" className="btn btn--ghost btn--sm" onClick={onOpenLabelScan}>
        <Icon name="camera" size={16} />
        Foto resi
      </button>
      <button type="button" className="btn btn--ghost btn--sm" onClick={onAddManual}>
        <Icon name="plus" size={16} strokeWidth={2.4} />
        Tambah paket manual
      </button>
    </div>
  )

  return (
    <div className="page dashboard">
      <div className="dashboard-head">
        <div>
          <h1>Dashboard</h1>
          <p className="page-sub">
            Ringkasan tindakan hari ini. Ketuk angka untuk melihat daftarnya.
          </p>
        </div>
        {backup.stale && (packages.length || recipients.length) ? (
          <span className="backup-badge" role="status">
            <Icon name="alert" size={14} />
            Backup basi
          </span>
        ) : null}
      </div>

      <section className="dash-card" aria-label="Langkah berikutnya">
        <div className="report-head">
          <div>
            <span className="report-eyebrow">Langkah berikutnya</span>
            <h2>{nextPackage ? 'Paket berikutnya diantar' : 'Pengantaran hari ini'}</h2>
          </div>
          <div className="report-rate">
            <strong>
              {todayCounts.delivered}/{todayCounts.total}
            </strong>
            <span>terkirim hari ini</span>
          </div>
        </div>

        {problematicToday.length ? (
          <div className="dash-warn" role="alert">
            <Icon name="alert" size={16} />
            <div className="dash-warn-body">
              <span>
                Penerima bermasalah ada paket hari ini. Hubungi dulu sebelum
                berangkat:
              </span>
              {problematicToday.map(({ recipient, pkg }) => {
                const tel = telLink(recipient?.phone || pkg.phone)
                return (
                  <span key={pkg.id} className="dash-warn-actions">
                    <strong>{recipient?.name || pkg.name}</strong>
                    {tel ? (
                      <a className="btn btn--ghost btn--sm" href={tel}>
                        <Icon name="phone" size={15} />
                        Telepon
                      </a>
                    ) : null}
                    <button
                      type="button"
                      className="btn btn--ghost btn--sm"
                      onClick={() => onOpenDetail?.(pkg)}
                    >
                      Detail paket
                    </button>
                  </span>
                )
              })}
            </div>
          </div>
        ) : null}

        {nextPackage ? (
          <>
            <button
              type="button"
              className="dash-next"
              onClick={() => onOpenDetail?.(nextPackage)}
            >
              <Icon name="navigation" size={18} />
              <span className="dash-next-body">
                <small>Berikutnya diantar, ketuk untuk detail</small>
                <strong>{nextPackage.name}</strong>
                {nextPackage.address ? <span>{nextPackage.address}</span> : null}
                <span>
                  {nextPackage.quantity} paket
                  {nextPackage.codAmount > 0
                    ? ` • COD ${formatRupiah(nextPackage.codAmount)}`
                    : ' • tanpa COD'}
                  {nextDistance !== null
                    ? ` • ${formatDistance(nextDistance)} garis lurus dari ${
                        settings.startPoint
                          ? settings.startPoint.label
                          : 'lokasi Anda'
                      }`
                    : ' • jarak belum diketahui, ambil lokasi atau atur titik awal'}
                </span>
                <span>{nextPackageReason(nextPackage, origin)}</span>
              </span>
              <Icon name="chevronRight" size={17} />
            </button>
            <button
              type="button"
              className="btn btn--accent btn--block dash-next-nav"
              onClick={() => onStartNavigation?.(nextPackage)}
            >
              <Icon name="navigation" size={17} />
              Mulai navigasi
            </button>
            <div className="btn-row dash-add-row">
              <button type="button" className="btn btn--ghost btn--sm" onClick={onOpenRoute}>
                <Icon name="route" size={16} />
                Rute hari ini
              </button>
              <button type="button" className="btn btn--ghost btn--sm" onClick={onOpenLabelScan}>
                <Icon name="camera" size={16} />
                Foto resi
              </button>
              <button type="button" className="btn btn--ghost btn--sm" onClick={onAddManual}>
                <Icon name="plus" size={16} strokeWidth={2.4} />
                Tambah manual
              </button>
            </div>
          </>
        ) : todayCounts.total ? (
          <>
            <p className="dash-note" style={{ marginTop: 10 }}>
              Semua pengantaran hari ini sudah selesai. Buat backup di bagian
              bawah bila ada data baru.
            </p>
            {addPackageRow}
          </>
        ) : (
          <div className="dash-empty-actions">
            <p className="dash-note">
              Belum ada pengantaran terjadwal hari ini. Mulai dari foto resi
              atau tambah paket manual.
            </p>
            <button
              type="button"
              className="btn btn--accent btn--block"
              onClick={onOpenLabelScan}
            >
              <Icon name="camera" size={17} />
              Foto resi
            </button>
            <button
              type="button"
              className="btn btn--ghost btn--block"
              onClick={onAddManual}
            >
              <Icon name="plus" size={16} strokeWidth={2.4} />
              Tambah paket manual
            </button>
          </div>
        )}

        {settings.startPoint ? (
          <p className="scope-note start-point-note" role="status">
            Titik awal tersimpan ({settings.startPoint.label}) mengalahkan
            lokasi sekarang: paket berikutnya dan urutan rute dihitung dari
            titik awal itu, bukan dari GPS Anda saat ini. Di Rute hari ini ada
            tombol Pakai lokasi sekarang bila Anda sudah berangkat dari tempat
            lain.
          </p>
        ) : null}
      </section>

      {failedUnscheduled.length ? (
        <section className="dash-card" aria-label="Paket gagal belum dijadwalkan ulang">
          <div className="report-head">
            <div>
              <span className="report-eyebrow">Perlu tindakan</span>
              <h2>Paket gagal antar</h2>
            </div>
            <div className="report-rate">
              <strong>{failedUnscheduled.length}</strong>
              <span>paket gagal</span>
            </div>
          </div>
          <div className="failed-list">
            {visibleFailed.map((pkg) => (
              <div key={pkg.id} className="failed-item">
                <button
                  type="button"
                  className="failed-main"
                  onClick={() => onOpenDetail?.(pkg)}
                >
                  <strong>{pkg.name}</strong>
                  <span>
                    {formatScheduleDate(pkg.deliveryDate)}
                    {pkg.failureReason ? ` • ${pkg.failureReason}` : ''}
                  </span>
                </button>
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  onClick={() => {
                    if (reschedulePackage(pkg.id, tomorrowKey())) {
                      notify(`${pkg.name} dijadwalkan ulang besok.`, 'default', {
                        label: 'Urungkan',
                        onClick: () =>
                          restorePackageSnapshot(
                            pkg,
                            packages.findIndex((item) => item.id === pkg.id),
                          ),
                      })
                    }
                  }}
                >
                  <Icon name="calendar" size={15} />
                  Besok
                </button>
              </div>
            ))}
          </div>
          {failedUnscheduled.length > 5 ? (
            <button
              type="button"
              className="btn btn--ghost btn--block"
              onClick={() => setShowAllFailed((value) => !value)}
              aria-expanded={showAllFailed}
            >
              {showAllFailed
                ? 'Tampilkan 5 saja'
                : `Lihat semua ${failedUnscheduled.length} paket gagal`}
            </button>
          ) : null}
        </section>
      ) : null}

      <section className="dash-card" aria-label="Ringkasan pengantaran hari ini">
        <div className="report-head">
          <div>
            <span className="report-eyebrow">Hari ini</span>
            <h2>Ringkasan pengantaran</h2>
          </div>
        </div>
        <div className="dash-today-grid dash-today-grid--four">
          <button type="button" className="dash-today-stat" onClick={() => openFilter('pending')}>
            <strong>{todayCounts.pending}</strong>
            <span>Belum diantar</span>
          </button>
          <button type="button" className="dash-today-stat" onClick={() => openFilter('delivering')}>
            <strong>{todayCounts.delivering}</strong>
            <span>Sedang diantar</span>
          </button>
          <button type="button" className="dash-today-stat" onClick={() => openFilter('delivered')}>
            <strong>{todayCounts.delivered}</strong>
            <span>Terkirim</span>
          </button>
          <button type="button" className="dash-today-stat" onClick={() => openFilter('problem')}>
            <strong>{todayCounts.failed}</strong>
            <span>Gagal atau retur</span>
          </button>
        </div>

        <div className="dash-cod-breakdown" aria-label="Rincian COD hari ini">
          <button type="button" className="dash-cod-line" onClick={() => openFilter('delivered')}>
            <span>COD terkumpul (terkirim)</span>
            <strong>{formatRupiah(todayCod.collected)}</strong>
          </button>
          <button type="button" className="dash-cod-line" onClick={() => openFilter('active')}>
            <span>COD belum terkumpul (paket aktif)</span>
            <strong>{formatRupiah(todayCod.outstanding)}</strong>
          </button>
          {todayCod.excluded > 0 ? (
            <button type="button" className="dash-cod-line" onClick={() => openFilter('problem')}>
              <span>
                COD gagal atau retur, tidak ditagih
                {todayCod.failedCod > 0 && todayCod.returnedCod > 0
                  ? ` (gagal ${formatRupiah(todayCod.failedCod)}, retur ${formatRupiah(todayCod.returnedCod)})`
                  : ''}
              </span>
              <strong>{formatRupiah(todayCod.excluded)}</strong>
            </button>
          ) : null}
          <div className="dash-cod-line dash-cod-line--total">
            <span>Total COD tercatat hari ini</span>
            <strong>{formatRupiah(todayCod.totalAll)}</strong>
          </div>
          <p className="dash-note">
            Total adalah terkumpul ditambah belum terkumpul ditambah COD
            gagal atau retur yang tidak ditagih, jadi angkanya menjumlah.
            Ketuk baris COD untuk melihat daftar paketnya.
          </p>
        </div>
      </section>

      <section className="dash-section">
        <div className="dash-section-head">
          <h2>Jadwal mendatang</h2>
          {upcomingAll.length ? (
            <span className="dash-section-meta">{upcomingAll.length} tanggal</span>
          ) : null}
        </div>
        <p className="dash-note">
          Titik antar adalah jumlah penerima atau alamat yang didatangi.
          Paket adalah jumlah koli di semua titik antar itu.
        </p>
        {upcoming.length ? (
          <div className="agenda-list">
            {upcoming.map((item) => (
              <button
                key={item.date}
                type="button"
                className="agenda-row"
                onClick={() => onOpenDate(item.date)}
              >
                <span className="agenda-date">
                  <Icon name="calendar" size={16} />
                  <strong>{agendaDateLabel(item.date)}</strong>
                  <small>{item.quantity} paket (koli)</small>
                </span>
                <span className="agenda-count">
                  <strong>{item.stops ?? item.orders}</strong>
                  <small>titik antar</small>
                </span>
                <Icon name="chevronRight" size={17} />
              </button>
            ))}
            {upcomingAll.length > upcoming.length ? (
              <p className="dash-note">
                Masih ada {upcomingAll.length - upcoming.length} tanggal lain di
                halaman Paket.
              </p>
            ) : null}
          </div>
        ) : (
          <p className="dash-empty">Belum ada pengantaran aktif setelah hari ini.</p>
        )}
      </section>

      <section className="dash-card report-card" aria-label="Performa tujuh hari terakhir">
        <div className="report-head">
          <div>
            <span className="report-eyebrow">7 hari terakhir</span>
            <h2>Performa pengantaran</h2>
          </div>
          <div className="report-rate">
            <strong>{report.successRate === null ? '-' : `${report.successRate}%`}</strong>
            <span>tingkat berhasil</span>
          </div>
        </div>
        <p className="dash-note">
          Tingkat berhasil adalah terkirim dibagi pengantaran yang sudah
          selesai diproses (terkirim, gagal, dan retur) dalam 7 hari
          terakhir. Paket aktif belum dihitung. Ketuk batang hari untuk
          melihat angkanya.
        </p>

        <div className="report-chart">
          {report.days.map((day) => {
            const height = report.maxTotal
              ? Math.max(8, Math.round((day.total / report.maxTotal) * 100))
              : 0
            const label = `${dayLabel(day.date)} ${formatScheduleDate(day.date)}: ${day.delivered} terkirim, ${day.failed} gagal, ${day.returned} retur, ${day.active} aktif`
            return (
              <button
                type="button"
                className={`report-day${selectedDay === day.date ? ' is-selected' : ''}`}
                key={day.date}
                title={label}
                aria-label={label}
                aria-pressed={selectedDay === day.date}
                onClick={() =>
                  setSelectedDay((prev) => (prev === day.date ? null : day.date))
                }
              >
                <span className="report-day-total">{day.total || ''}</span>
                <span className="report-track">
                  {day.total ? (
                    <span className="report-stack" style={{ height: `${height}%` }}>
                      {day.returned ? (
                        <span className="report-seg report-seg--returned" style={{ flex: day.returned }} />
                      ) : null}
                      {day.failed ? (
                        <span className="report-seg report-seg--failed" style={{ flex: day.failed }} />
                      ) : null}
                      {day.active ? (
                        <span className="report-seg report-seg--active" style={{ flex: day.active }} />
                      ) : null}
                      {day.delivered ? (
                        <span className="report-seg report-seg--delivered" style={{ flex: day.delivered }} />
                      ) : null}
                    </span>
                  ) : null}
                </span>
                <span className="report-day-label">{dayLabel(day.date)}</span>
              </button>
            )
          })}
        </div>
        {selectedDayData ? (
          <p className="dash-note report-day-detail" role="status">
            {dayLabel(selectedDayData.date)}, {formatScheduleDate(selectedDayData.date)}:{' '}
            {selectedDayData.delivered} terkirim, {selectedDayData.failed} gagal,{' '}
            {selectedDayData.returned} retur, {selectedDayData.active} aktif, total{' '}
            {selectedDayData.total} pengantaran.
          </p>
        ) : null}

        <div className="report-legend">
          <span><i className="report-dot report-dot--delivered" />Terkirim <strong>{report.delivered}</strong></span>
          <span><i className="report-dot report-dot--failed" />Gagal <strong>{report.failed}</strong></span>
          <span><i className="report-dot report-dot--returned" />Retur <strong>{report.returned}</strong></span>
          <span><i className="report-dot report-dot--active" />Aktif <strong>{report.active}</strong></span>
        </div>
      </section>

      <section className="dash-section">
        <h2>Cadangan dan laporan</h2>
        <div className={`backup-card${backup.warning ? ' is-warning' : ''}`}>
          <span className="backup-icon">
            <Icon name={backup.warning ? 'alert' : 'check'} size={19} />
          </span>
          <div className="backup-copy">
            <strong>{backup.label}</strong>
            <span>{backup.detail}</span>
          </div>
        </div>
        <div className="btn-row dash-backup-actions">
          <button
            type="button"
            className="btn btn--dark"
            onClick={handleBackup}
            disabled={!packages.length && !recipients.length}
          >
            <Icon name="download" size={16} />
            Buat backup JSON
          </button>
          <button
            type="button"
            className="btn btn--ghost"
            onClick={handleDownloadCsv}
            disabled={!packages.length}
          >
            <Icon name="download" size={16} />
            Unduh laporan CSV
          </button>
        </div>
        <p className="dash-note">
          Backup JSON berisi paket dan penerima untuk dipulihkan nanti, foto
          tidak ikut. Laporan CSV hanya tabel untuk dibaca atau dicetak,
          bukan backup dan tidak bisa dipulihkan ke aplikasi.
        </p>
      </section>
    </div>
  )
}

function agendaDateLabel(key) {
  const value = new Date(`${key}T00:00:00`)
  if (Number.isNaN(value.getTime())) return key
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).format(value)
}

function dayLabel(key) {
  const value = new Date(`${key}T00:00:00`)
  if (Number.isNaN(value.getTime())) return key
  return new Intl.DateTimeFormat('id-ID', { weekday: 'short' }).format(value)
}
