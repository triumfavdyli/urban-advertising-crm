import { CircleCheck } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { ToastContext } from './ToastContext'

export default function ToastProvider({ children }) {
  const [toast, setToast] = useState(null)
  const notify = useCallback((message) => setToast({ message }), [])

  useEffect(() => {
    if (!toast) return undefined
    const timer = setTimeout(() => setToast(null), 5000)
    return () => clearTimeout(timer)
  }, [toast])

  return (
    <ToastContext value={notify}>
      {children}
      <div role="status" className="pointer-events-none fixed inset-x-4 bottom-4 z-10 flex justify-end">
        {toast && (
          <p className="flex items-center gap-2 rounded-md bg-success px-4 py-3 text-sm text-white shadow-lg">
            <CircleCheck size={18} aria-hidden="true" />
            {toast.message}
          </p>
        )}
      </div>
    </ToastContext>
  )
}
