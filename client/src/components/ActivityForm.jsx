import { useState } from 'react'
import { fromInputDateTime, toInputDateTime } from '../i18n/format'
import t from '../i18n'
import { activityApi } from '../services/recordService'
import BusinessContactFields from './BusinessContactFields'
import Field from './Field'
import Options from './Options'
import RecordFormModal from './RecordFormModal'

export default function ActivityForm({ activity, onClose, onSaved }) {
  const [openedAt] = useState(() => new Date())

  async function save(values) {
    await activityApi.save(activity.id, {
      ...values,
      businessId: Number(values.businessId),
      contactId: Number(values.contactId) || null,
      activityDate: fromInputDateTime(values.activityDate),
    })
    onSaved()
  }

  return (
    <RecordFormModal
      title={activity.id ? t.editActivity : t.newActivity}
      labels={t.activityFields}
      defaults={{
        type: 'Call',
        ...activity,
        activityDate: toInputDateTime(activity.activityDate ?? openedAt),
      }}
      onSave={save}
      onClose={onClose}
    >
      {({ options, field }) => (
        <>
          <Field {...field('title')} required maxLength={200} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field {...field('type')} as="select" required>
              <Options labels={t.activityTypes} />
            </Field>
            <Field {...field('activityDate')} type="datetime-local" required />
          </div>
          <BusinessContactFields
            field={field}
            businesses={options.businesses}
            record={activity}
            locked={Boolean(activity.businessId)}
            required
          />
          <Field {...field('description')} as="textarea" rows={3} required maxLength={5000} />
          <Field {...field('outcome')} as="textarea" rows={2} maxLength={5000} />
        </>
      )}
    </RecordFormModal>
  )
}
