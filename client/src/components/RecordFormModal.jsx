import { useRequest } from '../hooks/useRequest'
import { useSubmit } from '../hooks/useSubmit'
import { getFormOptions } from '../services/recordService'
import FormActions from './FormActions'
import FormError from './FormError'
import LoadState from './LoadState'
import Modal from './Modal'

export default function RecordFormModal({
  title,
  labels,
  defaults,
  loadOptions = getFormOptions,
  submitLabel,
  onSave,
  onClose,
  children,
}) {
  const { data: options, error: loadError, reload } = useRequest(loadOptions)
  const { onSubmit, submitting, error, fields } = useSubmit(onSave)

  const field = (name) => ({
    name,
    label: labels[name],
    defaultValue: defaults[name] ?? '',
    error: fields[name],
  })

  return (
    <Modal title={title} onClose={onClose}>
      {options ? (
        <form onSubmit={onSubmit} className="space-y-4">
          {children({ options, field })}
          <FormError>{error}</FormError>
          <FormActions submitting={submitting} onCancel={onClose} submitLabel={submitLabel} />
        </form>
      ) : (
        <LoadState error={loadError} onRetry={reload} />
      )}
    </Modal>
  )
}
