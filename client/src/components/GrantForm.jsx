import t from '../i18n'
import { getGrantOptions, grantApi } from '../services/recordService'
import Field from './Field'
import Options from './Options'
import RecordFormModal from './RecordFormModal'

const toAmount = (value) => (value === '' ? null : Number(value))
const amountProps = { type: 'number', min: '0', max: '9999999999', step: '0.01' }

export default function GrantForm({ record: grant, onClose, onSaved }) {
  async function save(values) {
    await grantApi.save(grant.id, {
      ...values,
      amount: toAmount(values.amount),
      minAmount: toAmount(values.minAmount),
      maxAmount: toAmount(values.maxAmount),
    })
    onSaved()
  }

  return (
    <RecordFormModal
      title={grant.id ? t.editGrant : t.newGrant}
      labels={t.grantFields}
      defaults={{
        status: 'Open',
        ...grant,
        eligibleSectors: grant.eligibleSectors?.replaceAll(',', ', '),
      }}
      loadOptions={getGrantOptions}
      onSave={save}
      onClose={onClose}
    >
      {({ options, field }) => (
        <>
          <Field {...field('title')} required maxLength={200} />
          <Field {...field('institution')} required maxLength={200} list="institutions" />
          <datalist id="institutions">
            {options.institutions.map((value) => (
              <option key={value} value={value} />
            ))}
          </datalist>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field {...field('amount')} {...amountProps} />
            <Field {...field('deadline')} type="date" required />
            <Field {...field('minAmount')} {...amountProps} />
            <Field {...field('maxAmount')} {...amountProps} />
          </div>
          <Field {...field('status')} as="select" required>
            <Options labels={t.grantStatuses} />
          </Field>
          <Field {...field('eligibleSectors')} maxLength={2000} hint={t.sectorsHint} />
          <Field {...field('eligibilityCriteria')} as="textarea" rows={3} maxLength={20000} />
          <Field {...field('description')} as="textarea" rows={3} maxLength={20000} />
          <Field {...field('sourceUrl')} type="url" maxLength={500} placeholder="https://" />
        </>
      )}
    </RecordFormModal>
  )
}
