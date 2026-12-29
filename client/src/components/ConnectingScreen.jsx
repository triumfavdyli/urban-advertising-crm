import { useEffect, useState } from 'react'
import t from '../i18n'

const FADE_MS = 300

// Covers the page from the start, and fades out once "waiting" ends.
// index.html has a copy that shows until this code has loaded: keep them the same.
// If the server did not answer in time ("failed"), it offers to try again.
export default function ConnectingScreen({ waiting, failed, onRetry }) {
  const [mounted, setMounted] = useState(true)

  useEffect(() => {
    if (waiting) return undefined
    const timer = setTimeout(() => setMounted(false), FADE_MS)
    return () => clearTimeout(timer)
  }, [waiting])

  if (!mounted) return null

  return (
    <div
      style={{ transitionDuration: `${FADE_MS}ms` }}
      className={`fixed inset-0 z-20 flex flex-col items-center justify-center bg-nav px-6 text-center text-white transition-opacity motion-reduce:transition-none ${
        waiting ? 'opacity-100' : 'pointer-events-none opacity-0'
      }`}
    >
      <p className="text-2xl font-semibold">{t.appName}</p>
      {failed ? (
        <>
          <div role="alert">
            <p className="mt-8 font-medium">{t.connectError}</p>
            <p className="mt-1 text-sm text-white/70">{t.connectErrorHint}</p>
          </div>
          <button
            type="button"
            onClick={onRetry}
            className="mt-6 rounded-md bg-white px-4 py-2 font-medium text-nav hover:bg-white/90"
          >
            {t.tryAgain}
          </button>
        </>
      ) : (
        <div role="status">
          <span
            aria-hidden="true"
            className="mx-auto mt-8 block size-10 animate-spin rounded-full border-3 border-white/20 border-t-white"
          />
          <p className="mt-8 font-medium">{t.connecting}</p>
          <p className="mt-1 text-sm text-white/70">{t.connectingHint}</p>
        </div>
      )}
    </div>
  )
}
