import t from '../i18n'
import { primaryButton, secondaryButton } from './buttonStyles'

export default function FormActions({ submitting, onCancel, submitLabel = t.save }) {
  return (
    <div className="flex justify-end gap-3">
      <button type="button" onClick={onCancel} className={secondaryButton}>
        {t.cancel}
      </button>
      <button type="submit" disabled={submitting} className={primaryButton}>
        {submitting ? t.saving : submitLabel}
      </button>
    </div>
  )
}
