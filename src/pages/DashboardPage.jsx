import { useMemo } from 'react'
import Icon from '../components/Icon'
import { usePackages } from '../context/packagesContext'
import { useToast } from '../context/toastContext'
import { isActiveDelivery, orderDeliveries } from '../lib/geo'
import { aggregateRatingsByRecipient } from '../lib/rating'
import {
  buildDeliveriesCsv,
  buildSevenDayReport,
  buildUpcomingSchedule,
  summarizeCod,
} from '../lib/reporting'
import { formatRupiah } from '../lib/utils'
import { formatScheduleDate, todayKey, tomorrowKey } from '../lib/schedule'
import { backupMeta } from '../lib/storage'

const DAY_MS = 24 * 60 * 60 * 1000

function longDateLabel(key) {
  const value = new Date(`${key}T00:00:00`)
  if (Number.isNaN(value.getTime())) return key
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(value)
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

function backupStatus(lastExportedAt) {
  if (!lastExportedAt) {
    return {
      label: 'Belum pernah backup',
      detail: 'Buka Pengaturan (ikon roda gigi di kanan atas) untuk mencadangkan data.',
      warning: true,
    }
  }
  const days = Math.floor((Date.now() - lastExportedAt) / DAY_MS)
  if (days <= 0) {
    return {
      label: 'Backup terakhir hari ini',
      detail: 'Data sudah dicadangkan.',
      warning: false,
    }
  }
  if (days === 1) {
    return {
      label: 'Backup terakhir kemarin',
      detail: 'Cadangkan lagi jika ada data baru.',
      warning: false,
    }
  }
  return {
    label: `Backup terakhir ${days} hari lalu`,
    detail:
      days >= 7
        ? 'Sudah lebih dari sepekan. Buat cadangan baru di Pengaturan.'
        : 'Cadangkan lagi jika ada data baru.',
    warning: days >= 7,
  }
}

export default function DashboardPage({
  onOpenLabelScan,
  onAddManual,
  onOpenGuide,
  onOpenDate,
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
  const today = todayKey()
  const report = useMemo(() => buildSevenDayReport(packages, today), [packages, today])
  const upcomingAll = useMemo(
    () => buildUpcomingSchedule(packages, today),
    [packages, today],
  )
  const upcoming = upcomingAll.slice(0, 5)
  const backup = backupStatus(backupMeta().lastExportedAt)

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
  const nextPackage = useMemo(() => {
    const activeToday = todayPackages.filter(isActiveDelivery)
    if (!activeToday.length) return null
    const origin = settings.startPoint || myPos || null
    return orderDeliveries(activeToday, origin)[0] || activeToday[0]
  }, [todayPackages, settings.startPoint, myPos])
  const problematicToday = useMemo(() => {
    const aggregates = aggregateRatingsByRecipient(recipients, packages)
    const names = new Map(recipients.map((item) => [item.id, item.name]))
    const found = new Map()
    todayPackages
      .filter(isActiveDelivery)
      .forEach((pkg) => {
        if (!pkg.recipientId) return
        if (aggregates.get(pkg.recipientId)?.rating !== 'bermasalah') return
        found.set(pkg.recipientId, names.get(pkg.recipientId) || pkg.name)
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

  const handleDownloadCsv = () => {
    if (!packages.length) return
    const csv = buildDeliveriesCsv(packages)
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `kurirpin-laporan-${today}.csv`
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
    notify('Laporan CSV diunduh.')
  }

  return (
    <div className="page dashboard">
      <div className="dashboard-head">
        <div>
          <h1>Dashboard</h1>
          <p className="page-sub">{longDateLabel(today)}</p>
        </div>
      </div>

      <section className="dash-card" aria-label="Ringkasan pengiriman hari ini">
        <div className="report-head">
          <div>
            <span className="report-eyebrow">Hari ini</span>
            <h2>Pengiriman hari ini</h2>
          </div>
          <div className="report-rate">
            <strong>
              {todayCounts.delivered}/{todayCounts.total}
            </strong>
            <span>terkirim</span>
          </div>
        </div>

        <div className="dash-today-grid">
          <div className="dash-today-stat">
            <strong>{todayCounts.pending}</strong>
            <span>Menunggu</span>
          </div>
          <div className="dash-today-stat">
            <strong>{todayCounts.delivering}</strong>
            <span>Sedang diantar</span>
          </div>
          <div className="dash-today-stat">
            <strong>{todayCounts.failed}</strong>
            <span>Gagal atau retur</span>
          </div>
        </div>

        <div className="dash-cod-row">
          <span>
            COD terkumpul <strong>{formatRupiah(todayCod.collected)}</strong>
          </span>
          <span>
            COD belum terkumpul <strong>{formatRupiah(todayCod.outstanding)}</strong>
          </span>
        </div>

        {nextPackage ? (
          <>
            <button
              type="button"
              className="dash-next"
              onClick={() => onOpenDetail?.(nextPackage)}
            >
              <Icon name="navigation" size={18} />
              <span className="dash-next-body">
                <small>Berikutnya diantar</small>
                <strong>{nextPackage.name}</strong>
                {nextPackage.address ? <span>{nextPackage.address}</span> : null}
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
          </>
        ) : (
          <p className="dash-note" style={{ marginTop: 10 }}>
            {todayCounts.total
              ? 'Semua pengiriman hari ini sudah selesai.'
              : 'Belum ada pengiriman terjadwal hari ini.'}
          </p>
        )}

        {problematicToday.length ? (
          <div className="dash-warn" role="alert">
            <Icon name="alert" size={16} />
            <span>
              Penerima bermasalah ada paket hari ini: {problematicToday.join(', ')}.
              Hubungi dulu sebelum berangkat.
            </span>
          </div>
        ) : null}
      </section>

      {settings.startPoint ? (
        <p className="scope-note start-point-note" role="status">
          Titik awal tersimpan ({settings.startPoint.label}) mengalahkan
          lokasi sekarang: paket berikutnya dan urutan rute dihitung dari
          titik awal itu, bukan dari GPS Anda saat ini. Di Rute hari ini ada
          tombol Pakai lokasi sekarang bila Anda sudah berangkat dari tempat
          lain.
        </p>
      ) : null}

      <section className="dash-quick" aria-label="Akses cepat">
        <button type="button" className="btn btn--accent" onClick={onOpenLabelScan}>
          <Icon name="camera" size={16} />
          Foto resi
        </button>
        <button type="button" className="btn btn--dark" onClick={onAddManual}>
          <Icon name="plus" size={16} strokeWidth={2.4} />
          Tambah paket manual
        </button>
        <button type="button" className="btn btn--ghost" onClick={onOpenRoute}>
          <Icon name="route" size={16} />
          Rute hari ini
        </button>
        <button type="button" className="btn btn--ghost" onClick={onOpenGuide}>
          <Icon name="message" size={16} />
          Panduan dan bantuan
        </button>
      </section>

      {failedUnscheduled.length ? (
        <section className="dash-card" aria-label="Paket gagal belum dijadwalkan ulang">
          <div className="report-head">
            <div>
              <span className="report-eyebrow">Perlu dijadwalkan ulang</span>
              <h2>Paket gagal antar</h2>
            </div>
            <div className="report-rate">
              <strong>{failedUnscheduled.length}</strong>
              <span>paket</span>
            </div>
          </div>
          <div className="failed-list">
            {failedUnscheduled.slice(0, 5).map((pkg) => (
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
                      notify(
                        `${pkg.name} dijadwalkan ulang besok.`,
                        'default',
                        {
                          label: 'Urungkan',
                          onClick: () =>
                            restorePackageSnapshot(
                              pkg,
                              packages.findIndex((item) => item.id === pkg.id),
                            ),
                        },
                      )
                    }
                  }}
                >
                  <Icon name="calendar" size={15} />
                  Besok
                </button>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <section className="dash-card report-card" aria-label="Performa tujuh hari terakhir">
        <div className="report-head">
          <div>
            <span className="report-eyebrow">7 hari terakhir</span>
            <h2>Performa pengantaran</h2>
          </div>
          <div className="report-rate">
            <strong>{report.successRate === null ? '–' : `${report.successRate}%`}</strong>
            <span>tingkat berhasil</span>
          </div>
        </div>

        <div
          className="report-chart"
          role="img"
          aria-label={`${report.delivered} terkirim, ${report.failed} gagal, ${report.returned} retur, ${report.active} aktif dalam tujuh hari terakhir`}
        >
          {report.days.map((day) => {
            const height = report.maxTotal
              ? Math.max(8, Math.round((day.total / report.maxTotal) * 100))
              : 0
            const title = `${dayLabel(day.date)} ${day.date}: ${day.delivered} terkirim, ${day.failed} gagal, ${day.returned} retur, ${day.active} aktif`
            return (
              <div className="report-day" key={day.date} title={title}>
                <div className="report-track">
                  {day.total ? (
                    <div className="report-stack" style={{ height: `${height}%` }}>
                      {day.returned ? (
                        <span
                          className="report-seg report-seg--returned"
                          style={{ flex: day.returned }}
                        />
                      ) : null}
                      {day.failed ? (
                        <span
                          className="report-seg report-seg--failed"
                          style={{ flex: day.failed }}
                        />
                      ) : null}
                      {day.active ? (
                        <span
                          className="report-seg report-seg--active"
                          style={{ flex: day.active }}
                        />
                      ) : null}
                      {day.delivered ? (
                        <span
                          className="report-seg report-seg--delivered"
                          style={{ flex: day.delivered }}
                        />
                      ) : null}
                    </div>
                  ) : null}
                </div>
                <span className="report-day-label">{dayLabel(day.date)}</span>
              </div>
            )
          })}
        </div>

        <div className="report-legend">
          <span>
            <i className="report-dot report-dot--delivered" />
            Terkirim <strong>{report.delivered}</strong>
          </span>
          <span>
            <i className="report-dot report-dot--failed" />
            Gagal <strong>{report.failed}</strong>
          </span>
          <span>
            <i className="report-dot report-dot--returned" />
            Retur <strong>{report.returned}</strong>
          </span>
          <span>
            <i className="report-dot report-dot--active" />
            Aktif <strong>{report.active}</strong>
          </span>
        </div>
      </section>

      <section className="dash-section">
        <div className="dash-section-head">
          <h2>Jadwal mendatang</h2>
          {upcomingAll.length ? (
            <span className="dash-section-meta">{upcomingAll.length} tanggal</span>
          ) : null}
        </div>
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
                  <small>{item.quantity} paket</small>
                </span>
                <span className="agenda-count">
                  <strong>{item.orders}</strong>
                  <small>stop</small>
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
          <p className="dash-empty">
            Belum ada pengantaran aktif setelah hari ini.
          </p>
        )}
      </section>

      <section className="dash-section">
        <h2>Cadangan & laporan</h2>
        <div className={`backup-card${backup.warning ? ' is-warning' : ''}`}>
          <span className="backup-icon">
            <Icon name={backup.warning ? 'alert' : 'check'} size={19} />
          </span>
          <div className="backup-copy">
            <strong>{backup.label}</strong>
            <span>{backup.detail}</span>
          </div>
          <button
            type="button"
            className="btn btn--ghost btn--sm backup-action"
            onClick={handleDownloadCsv}
            disabled={!packages.length}
          >
            <Icon name="download" size={15} />
            Unduh laporan CSV
          </button>
        </div>
      </section>
    </div>
  )
}
