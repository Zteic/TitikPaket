import { useCallback, useEffect, useRef, useState } from 'react'
import { distanceMeters } from '../lib/geo'

const UNSUPPORTED = 'Perangkat ini tidak mendukung GPS.'

export default function useLiveLocation(enabled = true, options = {}) {
  const batterySaver = options.batterySaver === true
  const precise = options.precise !== false
  const relaxed = batterySaver && !precise
  const [position, setPosition] = useState(null)
  const [error, setError] = useState(() =>
    typeof navigator === 'undefined' || !navigator.geolocation ? UNSUPPORTED : '',
  )
  const watchRef = useRef(null)
  const lastEmitRef = useRef({ at: 0, lat: null, lng: null })

  const stop = useCallback(() => {
    if (watchRef.current !== null) {
      navigator.geolocation.clearWatch(watchRef.current)
      watchRef.current = null
    }
  }, [])

  const begin = useCallback(() => {
    if (
      typeof navigator === 'undefined' ||
      !navigator.geolocation ||
      watchRef.current !== null
    ) {
      return
    }

    watchRef.current = navigator.geolocation.watchPosition(
      (next) => {
        const candidate = {
          lat: next.coords.latitude,
          lng: next.coords.longitude,
          accuracy: next.coords.accuracy,
          heading: Number.isFinite(next.coords.heading)
            ? next.coords.heading
            : null,
          speed: Number.isFinite(next.coords.speed) ? next.coords.speed : null,
          ts: next.timestamp || Date.now(),
        }
        if (relaxed) {
          const now = Date.now()
          const last = lastEmitRef.current
          const moved =
            last.lat === null
              ? Infinity
              : distanceMeters({ lat: last.lat, lng: last.lng }, candidate)
          // Saat jauh dari tujuan, posisi cukup diperbarui tiap 8 detik
          // atau setelah bergerak 35 meter. Dekat belokan dan tujuan,
          // mode presisi mengambil alih tanpa jeda ini.
          if (now - last.at < 8000 && moved < 35) return
          lastEmitRef.current = { at: now, lat: candidate.lat, lng: candidate.lng }
        }
        setPosition(candidate)
        setError('')
      },
      (nextError) => {
        if (watchRef.current !== null) {
          navigator.geolocation.clearWatch(watchRef.current)
          watchRef.current = null
        }
        setError(
          nextError.code === 1
            ? 'Izin lokasi ditolak. Aktifkan izin lokasi untuk navigasi.'
            : nextError.message || 'Sinyal GPS tidak tersedia.',
        )
      },
      relaxed
        ? {
            enableHighAccuracy: false,
            maximumAge: 10000,
            timeout: 30000,
          }
        : {
            enableHighAccuracy: true,
            maximumAge: 2000,
            timeout: 20000,
          },
    )
  }, [relaxed])

  const start = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setError(UNSUPPORTED)
      return
    }
    begin()
  }, [begin])

  useEffect(() => {
    if (enabled) begin()
    return stop
  }, [enabled, begin, stop])

  return { position, error, start, stop }
}
