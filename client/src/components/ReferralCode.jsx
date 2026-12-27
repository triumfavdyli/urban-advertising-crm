import { Copy } from 'lucide-react'
import { useState } from 'react'
import { useToast } from '../hooks/useToast'
import t from '../i18n'
import { primaryButton } from './buttonStyles'

export default function ReferralCode({ code }) {
  const notify = useToast()
  const [failed, setFailed] = useState(false)

  async function copy() {
    try {
      await navigator.clipboard.writeText(code)
      setFailed(false)
      notify(t.copied)
    } catch {
      setFailed(true)
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <code className="min-w-0 rounded-md border border-slate-300 bg-slate-50 px-4 py-2 text-xl font-semibold tracking-wide break-all select-all">
          {code}
        </code>
        <button type="button" onClick={copy} className={primaryButton}>
          <Copy size={16} aria-hidden="true" />
          {t.copy}
        </button>
      </div>
      {failed && (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {t.copyFailed}
        </p>
      )}
    </>
  )
}
