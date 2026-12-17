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
import { todayKey } from '../lib/schedule'
import { buildTodayDeliveries } from '../lib/deliveries'
import { reschedulePatch, withAttempt } from '../lib/attempts'
import { nowIso } from '../lib/utils'
import { restoreSnapshotItem } from '../lib/uxSafety'
import { gpsErrorMessage } from '../lib/uxRilis2'
import PackagesContext from './packagesContext'

export default function PackagesProvider({ children }) {
  const [initialData] = useState(() => loadInitialData())
  const [packages, setPackages] = useState(initialData.packages)
  const [recipients, setRecipients] = useState(initialData.recipients)
  const [settings, setSettings] = useState(() => loadSettings())
  const [myPos, setMyPos] = useState(null)
  const [locating, setLocating] = useState(false)
  // Peringatan persisten bila penulisan penyimpanan lokal gagal.
  const [storageError, setStorageError] = useState(null)
  const dataRef = useRef({ packages, recipients, settings })
  const mounted = useRef(true)
  const migrationCount = initialData.migratedCount

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  useEffect(() => {
    dataRef.current = { packages, recipients, settings }
  }, [packages, recipients, settings])

  const reportSave = useCallback((result, label) => {
    if (result?.ok) {
      queueMicrotask(() =>
        setStorageError((prev) => {
          if (prev?.label === label) {
            window.dispatchEvent(
              new CustomEvent('titikpaket-storage', { detail: { ok: true } }),
            )
            return null
          }
          return prev
        }),
      )
      return true
    }
    window.dispatchEvent(
      new CustomEvent('titikpaket-storage', { detail: { ok: false } }),
    )
    queueMicrotask(() =>
      setStorageError({
        label,
        message: `Data ${label} belum tersimpan di perangkat. Penyimpanan mungkin penuh atau diblokir browser. Jangan tutup aplikasi dulu: buat backup dari Pengaturan, kosongkan ruang penyimpanan, lalu tekan Coba simpan lagi.`,
        at: Date.now(),
      }),
    )
    return false
  }, [])

  useEffect(() => {
    reportSave(savePackages(packages), 'paket')
  }, [packages, reportSave])

  useEffect(() => {
    reportSave(saveRecipients(recipients), 'penerima')
  }, [recipients, reportSave])

  useEffect(() => {
    reportSave(saveSettings(settings), 'pengaturan')
    applyDisplaySettings(settings)
  }, [settings, reportSave])

  // Tema Ikuti perangkat mengikuti perubahan tema sistem saat aplikasi
  // sedang dibuka, tanpa perlu memuat ulang.
  useEffect(() => {
    if (settings.theme !== 'system') return undefined
    if (typeof window.matchMedia !== 'function') return undefined
    const query = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = () => applyDisplaySettings(settings)
    query.addEventListener?.('change', onChange)
    return () => query.removeEventListener?.('change', onChange)
  }, [settings])

  const retryStorage = useCallback(() => {
    const current = dataRef.current
    const results = [
      reportSave(savePackages(current.packages), 'paket'),
      reportSave(saveRecipients(current.recipients), 'penerima'),
      reportSave(saveSettings(current.settings), 'pengaturan'),
    ]
    if (results.every(Boolean)) setStorageError(null)
    return results.every(Boolean)
  }, [reportSave])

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

  // Pulihkan snapshot paket persis seperti sebelum aksi (Urungkan),
  // termasuk status, riwayat percobaan, dan penilaian.
  const restorePackageSnapshot = useCallback((snapshot, index = 0) => {
    const normalized = normalizePackage(snapshot)
    if (!normalized) return null
    setPackages((prev) => restoreSnapshotItem(prev, normalized, index))
    return normalized
  }, [])

  const restoreRecipientSnapshot = useCallback(
    (snapshot, index = 0, linkedPackageIds = null) => {
      const normalized = normalizeRecipient(snapshot)
      if (!normalized) return null
      setRecipients((prev) => restoreSnapshotItem(prev, normalized, index))
      if (Array.isArray(linkedPackageIds) && linkedPackageIds.length) {
        const ids = new Set(linkedPackageIds)
        setPackages((prev) =>
          prev.map((pkg) =>
            ids.has(pkg.id) ? { ...pkg, recipientId: normalized.id } : pkg,
          ),
        )
      }
      return normalized
    },
    [],
  )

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

  const setDeliveryOrders = useCallback((ordersById) => {
    setPackages((prev) =>
      prev.map((pkg) =>
        Object.prototype.hasOwnProperty.call(ordersById, pkg.id)
          ? { ...pkg, deliveryOrder: ordersById[pkg.id] }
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
      return { created: additions.length, existing, additions }
    },
    [packages],
  )

  const replaceAll = useCallback((list, recipientList = []) => {
    setPackages(list.map(normalizePackage).filter(Boolean))
    setRecipients(recipientList.map(normalizeRecipient).filter(Boolean))
  }, [])

  const clearAll = useCallback(() => {
    setPackages([])
    setRecipients([])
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
    setSettings((prev) => ({
      ...prev,
      theme: ['system', 'light', 'dark'].includes(theme) ? theme : 'system',
    }))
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
            at: position.timestamp || Date.now(),
          }
          if (mounted.current) {
            setMyPos(point)
            setLocating(false)
          }
          resolve(point)
        },
        (error) => {
          if (mounted.current) setLocating(false)
          reject(new Error(gpsErrorMessage(error)))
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
      storageError,
      retryStorage,
      migrationCount,
      addPackage,
      restorePackage,
      restorePackageSnapshot,
      restoreRecipientSnapshot,
      updatePackage,
      removePackage,
      setStatus,
      reschedulePackage,
      setDeliverySequence,
      resetDeliverySequence,
      setDeliveryOrders,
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
      storageError,
      retryStorage,
      migrationCount,
      addPackage,
      restorePackage,
      restorePackageSnapshot,
      restoreRecipientSnapshot,
      updatePackage,
      removePackage,
      setStatus,
      reschedulePackage,
      setDeliverySequence,
      resetDeliverySequence,
      setDeliveryOrders,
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
