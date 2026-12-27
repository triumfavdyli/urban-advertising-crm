import t from '../i18n'
import { errorText } from '../services/errors'
import { secondaryButton } from './buttonStyles'

export default function LoadState({ error, onRetry }) {
  if (!error) {
    return (
      <p role="status" className="text-slate-600">
        {t.loading}
      </p>
    )
  }
  return (
    <div role="alert">
      <p>{errorText(error)}</p>
      <button type="button" onClick={onRetry} className={`mt-3 ${secondaryButton}`}>
        {t.tryAgain}
      </button>
    </div>
  )
}
