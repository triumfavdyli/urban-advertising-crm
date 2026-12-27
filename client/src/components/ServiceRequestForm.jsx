import { useSubmit } from '../hooks/useSubmit'
import t from '../i18n'
import { clientRequestApi } from '../services/recordService'
import Field from './Field'
import FormActions from './FormActions'
import FormError from './FormError'
import Modal from './Modal'
import Options from './Options'

export default function ServiceRequestForm({ record, onClose, onSaved }) {
  const { onSubmit, submitting, error, fields } = useSubmit(async (values) => {
    await clientRequestApi.save(null, values)
    onSaved()
  })
  const field = (name) => ({
    name,
    label: t.requestFields[name],
    defaultValue: record[name] ?? '',
    error: fields[name],
    required: true,
  })

  return (
    <Modal title={t.newRequest} onClose={onClose}>
      <form onSubmit={onSubmit} className="space-y-4">
        <Field {...field('subject')} maxLength={200} />
        <Field {...field('requestType')} as="select">
          <option value="">{t.choose}</option>
          <Options labels={t.requestTypes} />
        </Field>
        <Field {...field('description')} as="textarea" rows={5} maxLength={5000} />
        <FormError>{error}</FormError>
        <FormActions submitting={submitting} onCancel={onClose} submitLabel={t.send} />
      </form>
    </Modal>
  )
}
