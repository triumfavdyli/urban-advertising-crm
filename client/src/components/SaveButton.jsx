import t from '../i18n'
import { primaryButton } from './buttonStyles'

export default function SaveButton({ submitting }) {
  return (
    <button type="submit" disabled={submitting} className={primaryButton}>
      {submitting ? t.saving : t.save}
    </button>
  )
}
