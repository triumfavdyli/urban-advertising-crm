import t from '../i18n'
import { applicationApi, getApplicationOptions } from '../services/recordService'
import Field from './Field'
import Options from './Options'
import RecordFormModal from './RecordFormModal'

export default function ApplicationForm({ record, onClose, onSaved }) {
  async function save(values) {
    await applicationApi.save(record.id, {
      ...values,
      businessId: record.id ? record.businessId : Number(values.businessId),
      grantId: record.id ? record.grantId : Number(values.grantId),
      submissionDate: values.submissionDate || null,
    })
    onSaved()
  }

  return (
    <RecordFormModal
      title={record.id ? t.editApplication : t.newApplication}
      labels={t.applicationFields}
      defaults={{ status: 'Draft', ...record }}
      loadOptions={getApplicationOptions}
      onSave={save}
      onClose={onClose}
    >
      {({ options, field }) => (
        <>
          {record.id ? (
            <p className="text-sm font-medium">
              {record.business.name} · {record.grant.title}
            </p>
          ) : (
            <>
              <Field {...field('businessId')} as="select" required>
                <option value="">{t.choose}</option>
                {options.businesses.map((business) => (
                  <option key={business.id} value={business.id}>
                    {business.name}
                  </option>
                ))}
              </Field>
              <Field {...field('grantId')} as="select" required>
                <option value="">{t.choose}</option>
                {options.grants
                  .filter((grant) => grant.status === 'Open')
                  .map((grant) => (
                    <option key={grant.id} value={grant.id}>
                      {grant.title}
                      {grant.expired && ` (${t.expired})`}
                    </option>
                  ))}
              </Field>
            </>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field {...field('status')} as="select" required>
              <Options labels={t.applicationStatuses} />
            </Field>
            <Field {...field('submissionDate')} type="date" hint={t.submissionDateHint} />
          </div>
          <Field {...field('notes')} as="textarea" rows={3} maxLength={5000} />
          <Field
            {...field('clientNote')}
            as="textarea"
            rows={3}
            maxLength={5000}
            hint={t.visibleToClient}
          />
        </>
      )}
    </RecordFormModal>
  )
}
