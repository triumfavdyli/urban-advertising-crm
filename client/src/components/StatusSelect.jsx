import { useState } from 'react'
import { useToast } from '../hooks/useToast'
import t from '../i18n'
import { errorText } from '../services/errors'
import Field from './Field'
import Options from './Options'

export default function StatusSelect({ record, api, labels, onChanged }) {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const notify = useToast()

  async function handleChange(event) {
    setSaving(true)
    setError('')
    try {
      await api.setStatus(record.id, event.target.value)
      notify(t.statusChanged)
      onChanged()
    } catch (err) {
      setError(errorText(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Field
      as="select"
      label={t.changeStatus}
      value={record.status}
      disabled={saving}
      error={error}
      onChange={handleChange}
    >
      <Options labels={labels} />
    </Field>
  )
}
