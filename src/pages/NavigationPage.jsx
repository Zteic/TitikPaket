import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Icon from '../components/Icon'
import MapView from '../components/MapView'
import ProofPhotoButton from '../components/ProofPhotoButton'
import Sheet from '../components/Sheet'
import ConfirmDialog from '../components/ConfirmDialog'
import { manualArrivalNeedsConfirm } from '../lib/uxSafety'
import { usePackages } from '../context/packagesContext'
import { useToast } from '../context/toastContext'
import useLiveLocation from '../hooks/useLiveLocation'
import { FAILURE_REASONS } from '../lib/constants'
import {
  distanceMeters,
  formatDistance,
  formatDuration,
  googleMapsNavigateUrl,
  orderDeliveries,
  routeProgress,
} from '../lib/geo'
import { formatRupiah } from '../lib/utils'
import {
  buildOfflineRoute,
  fetchDrivingRoute,
  getCachedDrivingRoute,
  instructionText,
  maneuverIcon,
  nextInstruction,
} from '../lib/routing'

const OFF_ROUTE_METERS = 45
const REROUTE_DELAY_MS = 6000
const ARRIVAL_METERS = 35

export default function NavigationPage({ pkg, destinationOnly = false, onClose, onNext }) {
  const {
    packages,
    settings,
    setStatus,
    updatePackage,
    setBatterySaver,
    restorePackageSnapshot,
  } = usePackages()
  const { notify } = useToast()
  const [preciseMode, setPreciseMode] = useState(true)
  const live = useLiveLocation(true, {
    batterySaver: settings.batterySaver === true,
    precise: preciseMode,
  })
  const [route, setRoute] = useState(null)
  const [rerouting, setRerouting] = useState(false)
  const [routeError, setRouteError] = useState('')
  const [offlineMode, setOfflineMode] = useState('')
  const [muted, setMuted] = useState(false)
  const [arrived, setArrived] = useState(false)
  const [failOpen, setFailOpen] = useState(false)
  const [failReason, setFailReason] = useState('')
  const [manualArrived, setManualArrived] = useState(false)
  const [arriveConfirmOpen, setArriveConfirmOpen] = useState(false)

  const abortRef = useRef(null)
  const requestRef = useRef(0)
  const fetchingRef = useRef(false)
  const rerouteTimerRef = useRef(null)
  const routeAnchorRef = useRef(null)
  const lastRerouteAtRef = useRef(0)
  const arrivedRef = useRef(false)
  const spokenRef = useRef(new Set())
  const mutedRef = useRef(false)
  const wakeLockRef = useRef(null)
  const positionRef = useRef(live.position)

  useEffect(() => {
    positionRef.current = live.position
  }, [live.position])

  useEffect(() => {
    mutedRef.current = muted
  }, [muted])

  const speak = useCallback((text) => {
    if (mutedRef.current) return
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = 'id-ID'
    utterance.rate = 0.95
    window.speechSynthesis.cancel()
    window.speechSynthesis.speak(utterance)
  }, [])

  const loadRoute = useCallback(
    async (from, { quiet = false } = {}) => {
      if (!from) return
      abortRef.current?.abort()
      const controller = new AbortController()
      abortRef.current = controller
      const requestId = requestRef.current + 1
      requestRef.current = requestId
      fetchingRef.current = true
      if (!quiet) {
        setRerouting(true)
        setRouteError('')
      }

      try {
        const next = await fetchDrivingRoute(
          from,
          { lat: pkg.lat, lng: pkg.lng },
          { signal: controller.signal },
        )
        if (requestRef.current !== requestId) return
        spokenRef.current.clear()
        routeAnchorRef.current = {
          lat: from.lat,
          lng: from.lng,
          ts: Date.now(),
        }
        setOfflineMode('')
        setRouteError('')
        setRoute(next)
      } catch (error) {
        if (error.name === 'AbortError') return
        if (requestRef.current !== requestId) return
        const canFallback =
          error.network ||
          (typeof navigator !== 'undefined' && navigator.onLine === false)
        if (canFallback) {
          const target = { lat: pkg.lat, lng: pkg.lng }
          const cached = getCachedDrivingRoute(from, target)
          const fallback = cached || buildOfflineRoute(from, target)
          if (fallback) {
            setRoute(fallback)
            setOfflineMode(cached ? 'cache' : 'line')
            setRouteError('')
            return
          }
        }
        setRouteError(error.message || 'Gagal mengambil rute.')
      } finally {
        if (requestRef.current === requestId) {
          fetchingRef.current = false
          if (!quiet) setRerouting(false)
        }
      }
    },
    [pkg.lat, pkg.lng],
  )

  useEffect(() => {
    if (route || routeError || !live.position || fetchingRef.current) return
    loadRoute(live.position, { quiet: true })
  }, [live.position, route, routeError, loadRoute])

  const progress = useMemo(
    () =>
      route && live.position
        ? routeProgress(route.geometry, live.position)
        : null,
    [route, live.position],
  )

  const nextInfo = useMemo(
    () => (route ? nextInstruction(route, progress?.offsetMeters || 0) : null),
    [route, progress],
  )

  const remaining = progress?.remainingMeters ?? route?.distance ?? 0
  const remainingSeconds =
    route && route.distance
      ? route.duration * (remaining / route.distance)
      : null
  const targetDistance = live.position
    ? distanceMeters(live.position, pkg)
    : null

  useEffect(() => {
    const farFromDestination = remaining > 500
    const farFromTurn = !nextInfo || nextInfo.distance > 250
    const desired = !(
      settings.batterySaver &&
      farFromDestination &&
      farFromTurn &&
      !arrived
    )
    const timer = setTimeout(() => setPreciseMode(desired), 0)
    return () => clearTimeout(timer)
  }, [settings.batterySaver, remaining, nextInfo, arrived])
  const initialLoading =
    Boolean(live.position) && !route && !routeError && !live.error

  useEffect(() => {
    if (arrivedRef.current || targetDistance === null) return
    if (targetDistance > ARRIVAL_METERS) return
    arrivedRef.current = true
    const timer = setTimeout(() => {
      setArrived(true)
      speak('Anda telah tiba di tujuan.')
    }, 0)
    return () => clearTimeout(timer)
  }, [targetDistance, speak])

  useEffect(() => {
    if (!nextInfo?.step || arrived || muted) return
    const text = instructionText(nextInfo.step)
    const base = `${nextInfo.index}`
    for (const threshold of [300, 100]) {
      const key = `${base}:${threshold}`
      if (nextInfo.distance <= threshold && !spokenRef.current.has(key)) {
        spokenRef.current.add(key)
        speak(text)
        break
      }
    }
  }, [nextInfo, arrived, muted, speak])

  useEffect(() => {
    if (!route || !live.position || arrivedRef.current) return
    if (offlineMode) {
      if (rerouteTimerRef.current) {
        clearTimeout(rerouteTimerRef.current)
        rerouteTimerRef.current = null
      }
      return
    }
    if (fetchingRef.current) return
    const nextProgress = routeProgress(route.geometry, live.position)
    if (!nextProgress) return

    if (nextProgress.distanceFromRoute > OFF_ROUTE_METERS) {
      const anchor = routeAnchorRef.current
      const now = Date.now()
      const walked = anchor
        ? distanceMeters(live.position, anchor)
        : Infinity
      if (
        anchor &&
        (now - anchor.ts < 10000 ||
          walked < 70 ||
          now - lastRerouteAtRef.current < 30000)
      ) {
        return
      }
      if (!rerouteTimerRef.current) {
        rerouteTimerRef.current = setTimeout(() => {
          rerouteTimerRef.current = null
          lastRerouteAtRef.current = Date.now()
          const point = positionRef.current
          if (point) loadRoute(point)
        }, REROUTE_DELAY_MS)
      }
    } else if (rerouteTimerRef.current) {
      clearTimeout(rerouteTimerRef.current)
      rerouteTimerRef.current = null
    }
  }, [route, live.position, loadRoute, offlineMode])

  useEffect(() => {
    let active = true
    const requestWakeLock = async () => {
      if (!('wakeLock' in navigator) || document.visibilityState !== 'visible') {
        return
      }
      try {
        const sentinel = await navigator.wakeLock.request('screen')
        if (active) wakeLockRef.current = sentinel
      } catch {
        wakeLockRef.current = null
      }
    }

    requestWakeLock()
    const onVisibility = () => {
      if (document.visibilityState === 'visible' && !wakeLockRef.current) {
        requestWakeLock()
      }
    }
    document.addEventListener('visibilitychange', onVisibility)

    return () => {
      active = false
      document.removeEventListener('visibilitychange', onVisibility)
      if (wakeLockRef.current) {
        wakeLockRef.current.release?.()
        wakeLockRef.current = null
      }
    }
  }, [])

  useEffect(
    () => () => {
      abortRef.current?.abort()
      if (rerouteTimerRef.current) clearTimeout(rerouteTimerRef.current)
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel()
      }
    },
    [],
  )

  const handleRetry = () => {
    setRouteError('')
    if (live.error || !live.position) {
      live.start()
    }
    if (live.position) {
      loadRoute(live.position)
    }
  }

  const markArrivedManually = () => {
    arrivedRef.current = true
    setManualArrived(true)
    setArrived(true)
    speak('Anda telah tiba di tujuan.')
  }

  const handleManualArrive = () => {
    if (manualArrivalNeedsConfirm(targetDistance)) {
      setArriveConfirmOpen(true)
      return
    }
    markArrivedManually()
  }

  const undoSnapshot = {
    label: 'Urungkan',
    onClick: () =>
      restorePackageSnapshot(
        pkg,
        packages.findIndex((item) => item.id === pkg.id),
      ),
  }

  const handleComplete = () => {
    const next = orderDeliveries(
      packages.filter(
        (item) => item.id !== pkg.id && item.deliveryDate === pkg.deliveryDate,
      ),
      live.position,
    )[0]
    setStatus(pkg.id, 'delivered')
    if (next && onNext) {
      notify(`${pkg.name} terkirim. Lanjut ke ${next.name}.`, 'default', undoSnapshot)
      onNext(next)
      return
    }
    notify(`${pkg.name} ditandai terkirim.`, 'default', undoSnapshot)
    onClose()
  }

  const handleOpenFail = () => {
    setFailReason(pkg.failureReason || '')
    setFailOpen(true)
  }

  const handleFail = () => {
    if (!failReason) {
      notify('Pilih alasan gagal antar.', 'error')
      return
    }
    updatePackage(pkg.id, { status: 'failed', failureReason: failReason })
    notify(`${pkg.name} ditandai gagal antar.`, 'default', undoSnapshot)
    setFailOpen(false)
    onClose()
  }

  const etaText =
    remainingSeconds !== null && live.position
      ? new Date(
          live.position.ts + remainingSeconds * 1000,
        ).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
      : '-'

  let headline = 'Menunggu GPS'
  let detail = 'Izinkan akses lokasi untuk mulai navigasi.'
  let icon = 'locate'

  if (arrived) {
    headline = manualArrived ? 'Tiba di tujuan (ditandai manual)' : 'Tiba di tujuan'
    detail = pkg.address || pkg.name
    icon = 'flag'
  } else if (route && nextInfo?.step) {
    headline = instructionText(nextInfo.step)
    detail = `${formatDistance(nextInfo.distance)} lagi`
    icon = maneuverIcon(nextInfo.step)
  } else if (route) {
    headline = 'Lanjut ke tujuan'
    detail = formatDistance(remaining)
    icon = 'straight'
  } else if (routeError) {
    headline = 'Rute gagal dimuat'
    detail = routeError
    icon = 'alert'
  } else if (live.error) {
    headline = 'GPS tidak tersedia'
    detail = live.error
    icon = 'alert'
  } else if (initialLoading) {
    headline = 'Menghitung rute'
    detail = 'Mencari jalan terbaik menuju tujuan.'
    icon = 'route'
  }

  const showRetry =
    Boolean(routeError) || Boolean(live.error) || Boolean(offlineMode)

  return (
    <div className="page page--map nav-page">
      <MapView
        packages={[pkg]}
        selectedId={pkg.id}
        myPos={live.position}
        routeGeometry={route?.geometry}
        follow={Boolean(live.position)}
        followZoom={17}
        autoFit={false}
        reducedMotion={settings.batterySaver === true && !preciseMode}
      />

      <div className="nav-top">
        <div
          className={`nav-card ${arrived ? 'is-arrived' : ''} ${
            showRetry && !route ? 'is-error' : ''
          }`}
        >
          <span className="nav-maneuver">
            <Icon name={icon} size={24} strokeWidth={2.1} />
          </span>
          <div className="nav-copy">
            <strong>{headline}</strong>
            <span>{detail}</span>
          </div>
        </div>
        <button
          type="button"
          className="nav-exit"
          onClick={onClose}
          aria-label="Akhiri navigasi"
        >
          <Icon name="close" size={20} />
        </button>
      </div>

      <div className="nav-bottom">
        <div className="nav-destination">
          <span className="nav-destination-label">Menuju</span>
          <strong>{pkg.name}</strong>
          {pkg.address ? <p>{pkg.address}</p> : null}
          {pkg.codAmount > 0 ? (
            <p className="nav-cod">
              <Icon name="wallet" size={15} />
              Tagih COD {formatRupiah(pkg.codAmount)}
            </p>
          ) : null}
        </div>

        <div className="nav-stats">
          <div>
            <span>Sisa</span>
            <strong>{route ? formatDistance(remaining) : '-'}</strong>
          </div>
          <div>
            <span>Estimasi</span>
            <strong>{route ? formatDuration(remainingSeconds) : '-'}</strong>
          </div>
          <div>
            <span>Tiba</span>
            <strong>{route ? etaText : '-'}</strong>
          </div>
        </div>

        {!destinationOnly ? (
          <div className="nav-proof">
            <span>Bukti pengiriman</span>
            <ProofPhotoButton packageId={pkg.id} compact />
          </div>
        ) : null}

        {settings.batterySaver ? (
          <p className="nav-warning">
            {preciseMode
              ? 'Hemat baterai aktif, GPS presisi karena dekat belokan atau tujuan.'
              : 'Hemat baterai aktif, pembaruan GPS diperlambat selama masih jauh. Penghematan bergantung perangkat dan browser.'}
          </p>
        ) : null}
        {offlineMode ? (
          <p className="nav-warning">
            {offlineMode === 'cache'
              ? 'Mode offline: memakai rute terakhir yang tersimpan. Periksa kondisi jalan.'
              : 'Mode offline: arah garis lurus ke tujuan. Sambungkan internet untuk rute jalan.'}
          </p>
        ) : null}
        {routeError || offlineMode ? (
          <a
            className="btn btn--ghost btn--sm nav-backup-link"
            href={googleMapsNavigateUrl(pkg)}
            target="_blank"
            rel="noreferrer"
          >
            <Icon name="map" size={15} />
            Google Maps (cadangan)
          </a>
        ) : null}
        {routeError && route ? (
          <p className="nav-warning">Gagal menghitung ulang rute: {routeError}</p>
        ) : null}
        {rerouting && route ? (
          <p className="nav-warning">Menghitung ulang rute...</p>
        ) : null}

        <div className="nav-actions">
          {showRetry && !arrived ? (
            <button
              type="button"
              className="btn btn--accent btn--sm"
              onClick={handleRetry}
            >
              <Icon name="refresh" size={16} />
              Coba lagi
            </button>
          ) : null}
          {arrived ? (
            <button
              type="button"
              className="btn btn--accent btn--sm"
              onClick={destinationOnly ? onClose : handleComplete}
            >
              <Icon name="check" size={16} strokeWidth={2.4} />
              {destinationOnly ? 'Selesai' : 'Tandai terkirim'}
            </button>
          ) : null}
          {!arrived ? (
            <button
              type="button"
              className="btn btn--accent btn--sm"
              onClick={handleManualArrive}
            >
              <Icon name="flag" size={16} />
              Sudah tiba
            </button>
          ) : null}
          {!destinationOnly ? (
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={handleOpenFail}
            >
              <Icon name="alert" size={16} />
              Gagal antar
            </button>
          ) : null}
          <button
            type="button"
            className={`btn btn--sm ${settings.batterySaver ? 'btn--accent' : 'btn--ghost'}`}
            onClick={() => {
              const next = !settings.batterySaver
              setBatterySaver(next)
              notify(
                next
                  ? 'Hemat baterai aktif. GPS diperlambat saat masih jauh.'
                  : 'Hemat baterai mati. GPS selalu presisi.',
              )
            }}
            aria-pressed={settings.batterySaver === true}
          >
            <Icon name="battery" size={16} />
            Hemat baterai {settings.batterySaver ? 'aktif' : 'mati'}
          </button>
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={() => setMuted((prev) => !prev)}
          >
            <Icon name={muted ? 'volumeOff' : 'volume'} size={16} />
            {muted ? 'Suara mati' : 'Suara aktif'}
          </button>
        </div>
      </div>

      <ConfirmDialog
        open={arriveConfirmOpen}
        title="Tandai sudah tiba?"
        message={
          targetDistance !== null
            ? `GPS masih sekitar ${formatDistance(targetDistance)} dari pin tujuan. Bila paket sudah diserahkan atau penerima sudah ditemui, tandai tiba untuk menyelesaikan antar.`
            : 'Posisi GPS belum diketahui. Bila sudah sampai di tujuan, tandai tiba untuk menyelesaikan antar.'
        }
        primaryLabel="Belum, lanjut navigasi"
        onPrimary={() => setArriveConfirmOpen(false)}
        secondaryLabel="Sudah tiba"
        onSecondary={() => {
          setArriveConfirmOpen(false)
          markArrivedManually()
        }}
      />
      <Sheet
        open={failOpen}
        title="Gagal antar"
        onClose={() => setFailOpen(false)}
        footer={
          <div className="sheet-actions">
            <button
              type="button"
              className="btn btn--ghost"
              onClick={() => setFailOpen(false)}
            >
              Batal
            </button>
            <button
              type="button"
              className="btn btn--accent"
              disabled={!failReason}
              onClick={handleFail}
            >
              <Icon name="alert" size={16} />
              Tandai gagal
            </button>
          </div>
        }
      >
        <div className="fail-panel">
          <label className="field">
            <span className="field-label">Alasan gagal</span>
            <select
              value={failReason}
              onChange={(event) => setFailReason(event.target.value)}
            >
              <option value="">Pilih alasan...</option>
              {FAILURE_REASONS.map((reason) => (
                <option key={reason} value={reason}>
                  {reason}
                </option>
              ))}
            </select>
          </label>
        </div>
      </Sheet>
    </div>
  )
}
