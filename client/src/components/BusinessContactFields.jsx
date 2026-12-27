import { useState } from 'react'
import t from '../i18n'
import Field from './Field'

export default function BusinessContactFields({
  field,
  businesses,
  record,
  locked,
  required,
}) {
  const [businessId, setBusinessId] = useState(record.businessId ?? '')

  const current = record.business
  const choices =
    current && !businesses.some((business) => business.id === current.id)
      ? [{ ...current, contacts: record.contact ? [record.contact] : [] }, ...businesses]
      : businesses
  const selected = choices.find((business) => business.id === Number(businessId))
  const contacts = selected?.contacts ?? []

  const businessField = { ...field('businessId'), defaultValue: undefined }

  return (
    <>
      <Field
        {...businessField}
        as="select"
        required={required}
        disabled={locked}
        value={businessId}
        onChange={(event) => setBusinessId(event.target.value)}
      >
        <option value="">{required ? t.choose : t.noBusiness}</option>
        {choices.map((business) => (
          <option key={business.id} value={business.id}>
            {business.name}
          </option>
        ))}
      </Field>
      {locked && <input type="hidden" name="businessId" value={businessId} />}
      <Field key={businessId} {...field('contactId')} as="select" disabled={!contacts.length}>
        <option value="">{t.noContact}</option>
        {contacts.map((contact) => (
          <option key={contact.id} value={contact.id}>
            {contact.fullName}
          </option>
        ))}
      </Field>
    </>
  )
}
