import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import ToastContext from './toastContext'

export default function ToastProvider({ children }) {
  const [toast, setToast] = useState(null)
  const timer = useRef(null)

  const notify = useCallback((message, tone = 'default', action = null) => {
    if (timer.current) clearTimeout(timer.current)
    setToast({ id: Date.now(), message, tone, action })
    timer.current = setTimeout(
      () => setToast(null),
      action ? 6000 : 2600,
    )
  }, [])

  const dismiss = useCallback(() => {
    if (timer.current) clearTimeout(timer.current)
    setToast(null)
  }, [])

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current)
    },
    [],
  )

  const value = useMemo(() => ({ toast, notify, dismiss }), [toast, notify, dismiss])
  return <ToastContext.Provider value={value}>{children}</ToastContext.Provider>
}
