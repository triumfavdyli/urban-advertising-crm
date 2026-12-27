import { useSubmit } from '../hooks/useSubmit'
import t from '../i18n'
import { dangerButton, primaryButton, secondaryButton } from './buttonStyles'
import FormError from './FormError'
import Modal from './Modal'

export default function ConfirmDialog({
  title,
  message,
  confirmLabel,
  onConfirm,
  onClose,
  danger = true,
}) {
  const { onSubmit, submitting, error } = useSubmit(onConfirm)

  return (
    <Modal title={title} onClose={onClose}>
      <form onSubmit={onSubmit} className="space-y-4">
        <p className="text-sm text-slate-700">{message}</p>
        <FormError>{error}</FormError>
        <div className="flex justify-end gap-3">
          <button type="button" onClick={onClose} className={secondaryButton}>
            {t.cancel}
          </button>
          <button
            type="submit"
            disabled={submitting}
            className={danger ? dangerButton : primaryButton}
          >
            {confirmLabel}
          </button>
        </div>
      </form>
    </Modal>
  )
}
