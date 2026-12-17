import { useCallback, useEffect, useRef, useState } from 'react'

const UNSUPPORTED = 'Perangkat ini tidak mendukung GPS.'

export default function useLiveLocation(enabled = true) {
  const [position, setPosition] = useState(null)
  const [error, setError] = useState(() =>
    typeof navigator === 'undefined' || !navigator.geolocation ? UNSUPPORTED : '',
  )
  const watchRef = useRef(null)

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
        setPosition({
          lat: next.coords.latitude,
          lng: next.coords.longitude,
          accuracy: next.coords.accuracy,
          heading: Number.isFinite(next.coords.heading)
            ? next.coords.heading
            : null,
          speed: Number.isFinite(next.coords.speed) ? next.coords.speed : null,
          ts: next.timestamp || Date.now(),
        })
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
      {
        enableHighAccuracy: true,
        maximumAge: 2000,
        timeout: 20000,
      },
    )
  }, [])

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
