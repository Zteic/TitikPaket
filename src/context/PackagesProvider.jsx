import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import {
  applyDisplaySettings,
  loadInitialData,
  loadSettings,
  normalizePackage,
  normalizeRecipient,
  savePackages,
  saveRecipients,
  saveSettings,
} from '../lib/storage'
import { clearProofs, clearRecipientPhotos } from '../lib/proofs'
import { todayKey } from '../lib/schedule'
import { buildTodayDeliveries } from '../lib/deliveries'
import { reschedulePatch, withAttempt } from '../lib/attempts'
import { nowIso } from '../lib/utils'
import PackagesContext from './packagesContext'

export default function PackagesProvider({ children }) {
  const [initialData] = useState(() => loadInitialData())
  const [packages, setPackages] = useState(initialData.packages)
  const [recipients, setRecipients] = useState(initialData.recipients)
  const [settings, setSettings] = useState(() => loadSettings())
  const [myPos, setMyPos] = useState(null)
  const [locating, setLocating] = useState(false)
  const mounted = useRef(true)
  const migrationCount = initialData.migratedCount

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  useEffect(() => {
    savePackages(packages)
  }, [packages])

  useEffect(() => {
    saveRecipients(recipients)
  }, [recipients])

  useEffect(() => {
    saveSettings(settings)
    applyDisplaySettings(settings)
  }, [settings])

  const addPackage = useCallback((data) => {
    const normalized = normalizePackage({ ...data, createdAt: nowIso() })
    if (!normalized) return null
    setPackages((prev) => [normalized, ...prev])
    return normalized
  }, [])

  const restorePackage = useCallback((pkg) => {
    const normalized = normalizePackage(pkg)
    if (!normalized) return null
    setPackages((prev) =>
      prev.some((item) => item.id === normalized.id)
        ? prev
        : [normalized, ...prev],
    )
    return normalized
  }, [])

  const updatePackage = useCallback((id, patch) => {
    setPackages((prev) =>
      prev.map((pkg) => {
        if (pkg.id !== id) return pkg
        // Route every patch through the normalizer so an invalid status,
        // coordinate, quantity, or COD amount can never reach storage.
        const effectivePatch = withAttempt(pkg, patch)
        const normalized = normalizePackage({
          ...pkg,
          ...effectivePatch,
          id: pkg.id,
          createdAt: pkg.createdAt,
          updatedAt: nowIso(),
        })
        return normalized || pkg
      }),
    )
  }, [])

  const removePackage = useCallback((id) => {
    setPackages((prev) => prev.filter((pkg) => pkg.id !== id))
  }, [])

  const setStatus = useCallback(
    (id, status) => updatePackage(id, { status }),
    [updatePackage],
  )

  const reschedulePackage = useCallback(
    (id, date) => {
      const pkg = packages.find((item) => item.id === id)
      if (!pkg || pkg.status !== 'failed') return false
      updatePackage(id, reschedulePatch(pkg, date))
      return true
    },
    [packages, updatePackage],
  )

  const setDeliverySequence = useCallback((orderedIds) => {
    const ranks = new Map(
      orderedIds.map((id, index) => [id, index + 1]),
    )
    setPackages((prev) =>
      prev.map((pkg) => {
        const rank = ranks.get(pkg.id)
        if (!rank || rank === pkg.deliveryOrder) return pkg
        return { ...pkg, deliveryOrder: rank }
      }),
    )
  }, [])

  const resetDeliverySequence = useCallback((ids) => {
    const target = new Set(ids)
    setPackages((prev) =>
      prev.map((pkg) =>
        target.has(pkg.id) && pkg.deliveryOrder !== null
          ? { ...pkg, deliveryOrder: null }
          : pkg,
      ),
    )
  }, [])

  const addRecipient = useCallback((data) => {
    const normalized = normalizeRecipient({ ...data, createdAt: nowIso() })
    if (!normalized) return null
    setRecipients((prev) => [normalized, ...prev])
    return normalized
  }, [])

  const updateRecipient = useCallback((id, patch) => {
    setRecipients((prev) =>
      prev.map((recipient) => {
        if (recipient.id !== id) return recipient
        const normalized = normalizeRecipient({
          ...recipient,
          ...patch,
          id: recipient.id,
          createdAt: recipient.createdAt,
          updatedAt: nowIso(),
        })
        return normalized || recipient
      }),
    )
  }, [])

  const removeRecipient = useCallback((id) => {
    setRecipients((prev) => prev.filter((recipient) => recipient.id !== id))
    setPackages((prev) =>
      prev.map((pkg) =>
        pkg.recipientId === id ? { ...pkg, recipientId: null } : pkg,
      ),
    )
  }, [])

  const ensureTodayDeliveries = useCallback(
    (list) => {
      const { additions, existing } = buildTodayDeliveries(
        packages,
        list,
        todayKey(),
      )
      if (additions.length) {
        setPackages((prev) => [...additions, ...prev])
      }
      return { created: additions.length, existing }
    },
    [packages],
  )

  const replaceAll = useCallback((list, recipientList = []) => {
    setPackages(list.map(normalizePackage).filter(Boolean))
    setRecipients(recipientList.map(normalizeRecipient).filter(Boolean))
    clearRecipientPhotos().catch(() => {})
    clearProofs().catch(() => {})
  }, [])

  const clearAll = useCallback(() => {
    setPackages([])
    setRecipients([])
    clearRecipientPhotos().catch(() => {})
    clearProofs().catch(() => {})
  }, [])

  const setStartPoint = useCallback((point) => {
    setSettings((prev) => ({
      ...prev,
      startPoint: point
        ? {
            lat: Number(point.lat),
            lng: Number(point.lng),
            label: String(point.label || 'Titik awal'),
          }
        : null,
    }))
  }, [])

  const setTheme = useCallback((theme) => {
    setSettings((prev) => ({ ...prev, theme: theme === 'dark' ? 'dark' : 'light' }))
  }, [])

  const setBatterySaver = useCallback((enabled) => {
    setSettings((prev) => ({ ...prev, batterySaver: enabled === true }))
  }, [])

  const setTextSize = useCallback((textSize) => {
    setSettings((prev) => ({
      ...prev,
      textSize: ['normal', 'large', 'xlarge'].includes(textSize) ? textSize : 'normal',
    }))
  }, [])

  const locate = useCallback(() => {
    if (!navigator.geolocation) {
      return Promise.reject(new Error('Perangkat tidak mendukung GPS.'))
    }
    setLocating(true)
    return new Promise((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const point = {
            lat: position.coords.latitude,
            lng: position.coords.longitude,
            accuracy: position.coords.accuracy,
          }
          if (mounted.current) {
            setMyPos(point)
            setLocating(false)
          }
          resolve(point)
        },
        (error) => {
          if (mounted.current) setLocating(false)
          reject(new Error(error.message || 'Gagal mengambil lokasi.'))
        },
        { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 },
      )
    })
  }, [])

  const value = useMemo(
    () => ({
      packages,
      recipients,
      settings,
      myPos,
      locating,
      migrationCount,
      addPackage,
      restorePackage,
      updatePackage,
      removePackage,
      setStatus,
      reschedulePackage,
      setDeliverySequence,
      resetDeliverySequence,
      addRecipient,
      updateRecipient,
      removeRecipient,
      ensureTodayDeliveries,
      replaceAll,
      clearAll,
      setStartPoint,
      setTheme,
      setTextSize,
      setBatterySaver,
      locate,
    }),
    [
      packages,
      recipients,
      settings,
      myPos,
      locating,
      migrationCount,
      addPackage,
      restorePackage,
      updatePackage,
      removePackage,
      setStatus,
      reschedulePackage,
      setDeliverySequence,
      resetDeliverySequence,
      addRecipient,
      updateRecipient,
      removeRecipient,
      ensureTodayDeliveries,
      replaceAll,
      clearAll,
      setStartPoint,
      setTheme,
      setTextSize,
      setBatterySaver,
      locate,
    ],
  )

  return (
    <PackagesContext.Provider value={value}>{children}</PackagesContext.Provider>
  )
}
