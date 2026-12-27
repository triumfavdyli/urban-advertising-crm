import { Fragment, useState } from 'react'
import { Link } from 'react-router-dom'
import t from '../i18n'
import { commissionApi, getCommissionOptions } from '../services/recordService'
import Field from './Field'
import Options from './Options'
import RecordFormModal from './RecordFormModal'

export default function CommissionForm({ record, onClose, onSaved }) {
  const [switches, setSwitches] = useState(0)

  async function save(values) {
    await commissionApi.save(record.id, {
      ...values,
      referralId: record.id ? record.referralId : Number(values.referralId),
      amount: Number(values.amount),
      paymentDate: values.paymentDate || null,
    })
    onSaved()
  }

  return (
    <RecordFormModal
      title={record.id ? t.editCommission : t.newCommission}
      labels={t.commissionFields}
      defaults={{ status: 'Pending', ...record }}
      loadOptions={getCommissionOptions}
      onSave={save}
      onClose={onClose}
    >
      {({ options, field }) => (
        <>
          {record.id ? (
            <p className="text-sm font-medium">
              {record.partner.user.fullName} · {record.referral.business.name}
            </p>
          ) : (
            <PartnerAndReferral
              options={options}
              field={field}
              startReferralId={record.referralId}
              onSwitch={() => setSwitches((count) => count + 1)}
            />
          )}
          <Fragment key={switches}>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                {...field('amount')}
                type="number"
                min="0.01"
                max="9999999999"
                step="0.01"
                required
              />
              <Field {...field('status')} as="select" required>
                <Options labels={t.commissionStatuses} />
              </Field>
            </div>
            <Field {...field('paymentDate')} type="date" hint={t.paymentDateHint} />
            <Field
              {...field('notes')}
              as="textarea"
              rows={3}
              maxLength={5000}
              hint={t.internalNotesHint}
            />
          </Fragment>
        </>
      )}
    </RecordFormModal>
  )
}

function PartnerAndReferral({ options, field, startReferralId, onSwitch }) {
  const start = options.referrals.find(({ id }) => id === startReferralId)
  const [partnerId, setPartnerId] = useState(start ? String(start.partnerId) : '')
  const referrals = options.referrals.filter((item) => String(item.partnerId) === partnerId)
  const preselected =
    referrals.find(({ id }) => id === startReferralId) ??
    (referrals.length === 1 ? referrals[0] : null)

  function choosePartner(event) {
    if (partnerId) onSwitch()
    setPartnerId(event.target.value)
  }

  return (
    <>
      <Field
        {...field('partnerId')}
        as="select"
        required
        defaultValue={undefined}
        value={partnerId}
        onChange={choosePartner}
      >
        <option value="">{t.choose}</option>
        {options.partners.map(({ id, user, referralCode }) => (
          <option key={id} value={id}>
            {user.fullName} ({referralCode}){!user.isActive && ` – ${t.inactive}`}
          </option>
        ))}
      </Field>
      {partnerId && referrals.length === 0 ? (
        <p className="rounded-md bg-blue-50 px-3 py-2 text-sm">
          {t.partnerWithoutReferrals}{' '}
          <Link to="/crm/referrals" className="font-medium text-blue-800 hover:underline">
            {t.partnerReferrals}
          </Link>
        </p>
      ) : (
        <Field
          {...field('referralId')}
          key={partnerId}
          as="select"
          required
          disabled={!partnerId}
          defaultValue={preselected?.id ?? ''}
          hint={partnerId ? undefined : t.choosePartnerFirst}
        >
          <option value="">{t.choose}</option>
          {referrals.map((referral) => (
            <option key={referral.id} value={referral.id}>
              {referral.business.name} ({t.referralStatuses[referral.status]})
            </option>
          ))}
        </Field>
      )}
    </>
  )
}
