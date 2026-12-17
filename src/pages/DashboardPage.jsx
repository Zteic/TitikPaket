import { useMemo } from 'react'
import Icon from '../components/Icon'
import { usePackages } from '../context/packagesContext'
import { useToast } from '../context/toastContext'
import {
  buildDeliveriesCsv,
  buildSevenDayReport,
  buildUpcomingSchedule,
} from '../lib/reporting'
import { todayKey } from '../lib/schedule'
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
      detail: 'Buka Pengaturan di halaman Rute untuk mencadangkan data.',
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

export default function DashboardPage({ onOpenDate }) {
  const { packages } = usePackages()
  const { notify } = useToast()
  const today = todayKey()
  const report = useMemo(() => buildSevenDayReport(packages, today), [packages, today])
  const upcomingAll = useMemo(
    () => buildUpcomingSchedule(packages, today),
    [packages, today],
  )
  const upcoming = upcomingAll.slice(0, 5)
  const backup = backupStatus(backupMeta().lastExportedAt)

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
          <h1>Laporan & jadwal</h1>
          <p className="page-sub">{longDateLabel(today)}</p>
        </div>
      </div>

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
