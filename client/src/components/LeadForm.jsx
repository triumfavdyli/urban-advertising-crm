import t from '../i18n'
import { leadApi } from '../services/recordService'
import BusinessContactFields from './BusinessContactFields'
import EmployeeField from './EmployeeField'
import Field from './Field'
import Options from './Options'
import RecordFormModal from './RecordFormModal'

const toId = (value) => Number(value) || null

export default function LeadForm({ lead, onClose, onSaved }) {
  async function save(values) {
    await leadApi.save(lead.id, {
      ...values,
      businessId: toId(values.businessId),
      contactId: toId(values.contactId),
      assignedEmployeeId: toId(values.assignedEmployeeId),
      source: values.source || null,
      estimatedValue: values.estimatedValue === '' ? null : Number(values.estimatedValue),
    })
    onSaved()
  }

  return (
    <RecordFormModal
      title={lead.id ? t.editLead : t.newLead}
      labels={t.leadFields}
      defaults={{ status: 'New', ...lead }}
      onSave={save}
      onClose={onClose}
    >
      {({ options, field }) => (
        <>
          <Field {...field('title')} required maxLength={200} />
          <BusinessContactFields
            field={field}
            businesses={options.businesses}
            record={lead}
            locked={Boolean(lead.businessId)}
            required
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field {...field('status')} as="select" required>
              <Options labels={t.leadStatuses} />
            </Field>
            <Field {...field('source')} as="select">
              <option value="">{t.notSpecified}</option>
              <Options labels={t.businessSources} />
            </Field>
            <Field
              {...field('estimatedValue')}
              type="number"
              min="0"
              max="9999999999"
              step="0.01"
            />
            <EmployeeField
              {...field('assignedEmployeeId')}
              employees={options.employees}
              current={lead.assignedEmployee}
              emptyLabel={t.sameAsBusiness}
            />
          </div>
          <Field {...field('description')} as="textarea" rows={3} maxLength={5000} />
          <Field {...field('notes')} as="textarea" rows={2} maxLength={5000} />
        </>
      )}
    </RecordFormModal>
  )
}
