import t from '../i18n'
import { referralApi } from '../services/recordService'
import Field from './Field'
import Options from './Options'
import RecordFormModal from './RecordFormModal'

const today = () => new Date().toLocaleDateString('sv-SE')

export default function ReferralForm({ record, onClose, onSaved }) {
  async function save(values) {
    await referralApi.save(record.id, {
      ...values,
      ...(!record.id && { businessId: Number(values.businessId) }),
    })
    onSaved()
  }

  return (
    <RecordFormModal
      title={record.id ? t.editReferral : t.newReferral}
      labels={t.referralFields}
      defaults={{ status: 'New', referralDate: today(), ...record }}
      onSave={save}
      onClose={onClose}
    >
      {({ options, field }) => (
        <>
          {record.id ? (
            <p className="text-sm font-medium">
              {record.business.name} · {record.partner.user.fullName}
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
              <Field
                {...field('referralCode')}
                required
                maxLength={50}
                autoComplete="off"
                hint={t.referralCodeHint}
              />
            </>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field {...field('referralDate')} type="date" required max={today()} />
            <Field {...field('status')} as="select" required hint={t.referralStatusHint}>
              <Options labels={t.referralStatuses} />
            </Field>
          </div>
          <Field
            {...field('notes')}
            as="textarea"
            rows={3}
            maxLength={5000}
            hint={t.internalNotesHint}
          />
        </>
      )}
    </RecordFormModal>
  )
}
