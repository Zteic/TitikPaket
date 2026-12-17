import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import ToastContext from './toastContext'
import { enqueueToast, toastDuration } from '../lib/uxSafety'

// Toast bertumpuk dalam antrean kecil: toast baru tidak menimpa toast
// Urungkan yang masih tampil. Toast aksi tampil 10 detik, error 8
// detik, info biasa 4 detik.
export default function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])
  const timers = useRef(new Map())
  const counter = useRef(0)
  const storageBroken = useRef(false)

  useEffect(() => {
    const onStorage = (event) => {
      storageBroken.current = event.detail?.ok === false
    }
    window.addEventListener('titikpaket-storage', onStorage)
    return () => window.removeEventListener('titikpaket-storage', onStorage)
  }, [])

  const dismiss = useCallback((id) => {
    if (id === undefined) {
      timers.current.forEach((timer) => clearTimeout(timer))
      timers.current.clear()
      setToasts([])
      return
    }
    const timer = timers.current.get(id)
    if (timer) clearTimeout(timer)
    timers.current.delete(id)
    setToasts((prev) => prev.filter((toast) => toast.id !== id))
  }, [])

  const notify = useCallback(
    (message, tone = 'default', action = null) => {
      counter.current += 1
      // Selama penyimpanan gagal, toast berhasil tidak boleh tampil.
      const honestTone =
        storageBroken.current && tone === 'default' && !action ? 'error' : tone
      const honestMessage =
        storageBroken.current && tone === 'default' && !action
          ? 'Belum tersimpan di perangkat. Periksa peringatan penyimpanan di atas.'
          : message
      const toast = {
        id: counter.current,
        message: honestMessage,
        tone: honestTone,
        action,
      }
      setToasts((prev) => enqueueToast(prev, toast))
      const timer = setTimeout(() => dismiss(toast.id), toastDuration(toast))
      timers.current.set(toast.id, timer)
      return toast.id
    },
    [dismiss],
  )

  useEffect(
    () => () => {
      timers.current.forEach((timer) => clearTimeout(timer))
      timers.current.clear()
    },
    [],
  )

  const value = useMemo(
    () => ({ toasts, toast: toasts[toasts.length - 1] || null, notify, dismiss }),
    [toasts, notify, dismiss],
  )
  return <ToastContext.Provider value={value}>{children}</ToastContext.Provider>
}
