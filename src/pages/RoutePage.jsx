import { useEffect, useMemo, useRef, useState } from 'react'
import Icon from '../components/Icon'
import StatusBadge from '../components/StatusBadge'
import { usePackages } from '../context/packagesContext'
import { useToast } from '../context/toastContext'
import {
  buildRoute,
  formatDistance,
  googleMapsRouteUrl,
} from '../lib/geo'
import { formatScheduleDate, todayKey } from '../lib/schedule'

export default function RoutePage({
  onOpenDetail,
  onOpenSettings,
  onStartNavigation,
  focus,
  onBack,
}) {
  const { packages, settings, myPos, locating, locate } = usePackages()
  const { notify } = useToast()
  const [scope, setScope] = useState(() => {
    const target = focus?.id
      ? packages.find((pkg) => pkg.id === focus.id)
      : null
    return target && target.deliveryDate !== todayKey() ? 'all' : 'today'
  })
  const [highlightId, setHighlightId] = useState(focus?.id || null)
  const [useCurrentLocation, setUseCurrentLocation] = useState(false)
  const stopRefs = useRef(new Map())

  const today = todayKey()
  const origin = useCurrentLocation ? myPos : settings.startPoint || myPos || null

  const scopedPackages = useMemo(
    () =>
      packages.filter(
        (pkg) =>
          (pkg.status === 'pending' || pkg.status === 'delivering') &&
          (scope === 'all' || pkg.deliveryDate === today),
      ),
    [packages, scope, today],
  )

  const route = useMemo(
    () => buildRoute(scopedPackages, origin),
    [scopedPackages, origin],
  )

  const totalQuantity = useMemo(
    () => scopedPackages.reduce((sum, pkg) => sum + (pkg.quantity || 0), 0),
    [scopedPackages],
  )

  const otherDayActive = useMemo(
    () =>
      packages.filter(
        (pkg) =>
          (pkg.status === 'pending' || pkg.status === 'delivering') &&
          pkg.deliveryDate !== today,
      ).length,
    [packages, today],
  )

  const handleLocate = async () => {
    try {
      await locate()
      setUseCurrentLocation(true)
      notify('Rute disusun dari lokasi Anda sekarang. Titik awal tersimpan tidak diubah.')
    } catch (error) {
      notify(error.message || 'Gagal mengambil lokasi.', 'error')
    }
  }

  useEffect(() => {
    if (!focus?.id) return undefined
    const stop = route.stops.find((item) => item.pkg.id === focus.id)
    if (!stop) return undefined
    const node = stopRefs.current.get(focus.id)
    if (node) {
      node.scrollIntoView({ block: 'center', behavior: 'smooth' })
    }
    const timer = setTimeout(() => setHighlightId(null), 4000)
    return () => clearTimeout(timer)
  }, [focus?.id, focus?.ts, route.stops])

  const averageDistance = route.stops.length
    ? route.totalMeters / route.stops.length
    : 0
  const fullRouteUrl = origin ? googleMapsRouteUrl(origin, route.stops) : ''

  return (
    <div className="page">
      <div className="page-head">
        {onBack ? (
          <button
            type="button"
            className="icon-btn"
            onClick={onBack}
            aria-label="Kembali ke Dashboard"
            title="Kembali ke Dashboard"
          >
            <Icon name="chevronLeft" size={20} />
          </button>
        ) : null}
        <div>
          <h1>Rute hari ini</h1>
          <p className="page-sub">
            {scope === 'today'
              ? 'Urutan prioritas kurir, lalu jarak terdekat untuk hari ini.'
              : 'Paket prioritas kurir lebih dulu, lalu jarak terdekat.'}
          </p>
        </div>
        <button
          type="button"
          className="icon-btn icon-btn--dark"
          onClick={onOpenSettings}
          aria-label="Pengaturan titik awal"
        >
          <Icon name="settings" size={20} />
        </button>
      </div>

      <div className="origin-card">
        <span className="origin-icon">
          <Icon name="target" size={20} />
        </span>
        <div className="origin-body">
          <span className="origin-label">Titik awal</span>
          {origin ? (
            <>
              <strong>
                {useCurrentLocation ? 'Lokasi saya sekarang' : settings.startPoint ? settings.startPoint.label : 'Lokasi saya saat ini'}
              </strong>
              <span>Titik tersimpan di peta</span>
            </>
          ) : (
            <strong>Belum ditentukan</strong>
          )}
        </div>
      </div>

{settings.startPoint && !useCurrentLocation ? (
        <p className="scope-note start-point-note" role="status">
          Titik awal tersimpan mengalahkan lokasi sekarang, jadi urutan rute
          dihitung dari {settings.startPoint.label}, bukan dari GPS Anda saat
          ini.
        </p>
      ) : null}
      {useCurrentLocation ? (
        <p className="scope-note start-point-note" role="status">
          Rute sedang dihitung dari lokasi Anda sekarang. Titik awal
          tersimpan tidak diubah.
        </p>
      ) : null}
      <div className="btn-row">
        <button
          type="button"
          className="btn btn--ghost btn--sm"
          onClick={handleLocate}
          disabled={locating}
        >
          <Icon name="locate" size={16} />
          {locating ? 'Mengambil lokasi...' : 'Pakai lokasi sekarang'}
        </button>
        {settings.startPoint && useCurrentLocation ? (
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={() => setUseCurrentLocation(false)}
          >
            Kembali ke titik awal tersimpan
          </button>
        ) : null}
      </div>

      <div className="chips scope-chips" role="tablist" aria-label="Cakupan rute">
        <button
          type="button"
          className={`chip ${scope === 'today' ? 'is-active' : ''}`}
          onClick={() => setScope('today')}
        >
          Hari ini
        </button>
        <button
          type="button"
          className={`chip ${scope === 'all' ? 'is-active' : ''}`}
          onClick={() => setScope('all')}
        >
          Semua aktif
        </button>
      </div>

      {origin ? (
        <>
          <div className="route-stats route-stats--four">
            <div className="stat">
              <span className="stat-value">{route.stops.length}</span>
              <span className="stat-label">titik antar</span>
            </div>
            <div className="stat">
              <span className="stat-value">{totalQuantity}</span>
              <span className="stat-label">paket</span>
            </div>
            <div className="stat">
              <span className="stat-value">{formatDistance(route.totalMeters)}</span>
              <span className="stat-label">total jarak garis lurus</span>
            </div>
            <div className="stat">
              <span className="stat-value">{formatDistance(averageDistance)}</span>
              <span className="stat-label">rata-rata per titik antar</span>
            </div>
          </div>

          {route.stops.length > 0 ? (
            <>
              <button
                type="button"
                className="btn btn--accent btn--block"
                onClick={() => onStartNavigation(route.stops[0].pkg)}
              >
                <Icon name="navigation" size={18} />
                Mulai navigasi: {route.stops[0].pkg.name}
              </button>
              <p className="note">
                Navigasi utama berjalan di dalam aplikasi, berurutan per titik
                antar. Setelah satu paket selesai, aplikasi lanjut ke titik
                antar berikutnya. Jarak di halaman ini garis lurus untuk
                menyusun urutan, bukan jarak jalan.
              </p>
              <a
                className="btn btn--ghost btn--sm"
                href={fullRouteUrl}
                target="_blank"
                rel="noreferrer"
              >
                <Icon name="map" size={15} />
                Rute penuh Google Maps (cadangan)
              </a>
              {route.stops.length > 10 ? (
                <p className="note">
                  Cadangan Google Maps hanya memuat 10 titik pertama. Navigasi
                  internal tidak dibatasi jumlah titik antar.
                </p>
              ) : null}

              <ol className="route-list">
                {route.stops.map((stop, index) => (
                  <li
                    className={`route-stop${
                      highlightId === stop.pkg.id ? ' is-highlight' : ''
                    }`}
                    key={stop.pkg.id}
                    ref={(node) => {
                      if (node) {
                        stopRefs.current.set(stop.pkg.id, node)
                      } else {
                        stopRefs.current.delete(stop.pkg.id)
                      }
                    }}
                  >
                    <span className="route-index">{index + 1}</span>
                    <div className="route-card">
                      <div className="route-card-head">
                        <strong className="route-name">{stop.pkg.name}</strong>
                        <StatusBadge status={stop.pkg.status} short />
                      </div>
                      {stop.pkg.address ? (
                        <p className="pkg-addr">{stop.pkg.address}</p>
                      ) : null}
                      <div className="route-meta">
                        <span>
                          <Icon name="route" size={13} />
                          {formatDistance(stop.distanceFromPrev)} garis lurus dari titik sebelumnya
                        </span>
                        <span>
                          <Icon name="target" size={13} />
                          total garis lurus {formatDistance(stop.cumulativeMeters)}
                        </span>
                        {scope === 'all' ? (
                          <span>
                            <Icon name="calendar" size={13} />
                            Jadwal {formatScheduleDate(stop.pkg.deliveryDate)}
                          </span>
                        ) : null}
                        <span>
                          <Icon name="package" size={13} />
                          {stop.pkg.quantity} paket
                        </span>
                      </div>
                      <div className="route-actions">
                        <button
                          type="button"
                          className="btn btn--dark btn--sm"
                          onClick={() => onStartNavigation(stop.pkg)}
                        >
                          <Icon name="navigation" size={15} />
                          Mulai navigasi
                        </button>
                        <button
                          type="button"
                          className="btn btn--ghost btn--sm"
                          onClick={() => onOpenDetail(stop.pkg)}
                        >
                          Detail
                        </button>
                      </div>
                    </div>
                  </li>
                ))}
              </ol>
            </>
          ) : (
            <div className="empty-state">
              <span className="empty-icon">
                <Icon name="check" size={30} strokeWidth={2.2} />
              </span>
              <h2>
                {scope === 'today' && otherDayActive > 0
                  ? 'Tidak ada paket hari ini'
                  : 'Semua paket selesai'}
              </h2>
              <p>
                {scope === 'today' && otherDayActive > 0
                  ? `Masih ada ${otherDayActive} paket aktif di tanggal lain. Pilih "Semua aktif" untuk menyusun rutenya.`
                  : 'Tidak ada paket berstatus belum diantar atau sedang diantar pada cakupan ini.'}
              </p>
            </div>
          )}
        </>
      ) : (
        <div className="empty-state">
          <span className="empty-icon">
            <Icon name="route" size={30} />
          </span>
          <h2>Tentukan titik awal</h2>
          <p>
            Gunakan GPS untuk memulai dari posisi Anda, atau atur titik awal
            lewat ikon pengaturan di kanan atas.
          </p>
          <button
            type="button"
            className="btn btn--accent"
            onClick={handleLocate}
            disabled={locating}
          >
            <Icon name="locate" size={17} />
            {locating ? 'Mengambil lokasi...' : 'Gunakan lokasi saya'}
          </button>
        </div>
      )}

{origin && !settings.startPoint && !useCurrentLocation ? (
        <p className="note">
          Titik awal dari lokasi saat ini. Simpan lokasi gudang di Pengaturan agar
          rute selalu konsisten.
        </p>
      ) : null}
    </div>
  )
}
