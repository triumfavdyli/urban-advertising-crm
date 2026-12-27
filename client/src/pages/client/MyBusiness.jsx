import { Pencil, Send } from 'lucide-react'
import { useState } from 'react'
import { secondaryButton } from '../../components/buttonStyles'
import DetailRows from '../../components/DetailRows'
import Field from '../../components/Field'
import FormActions from '../../components/FormActions'
import FormError from '../../components/FormError'
import LoadState from '../../components/LoadState'
import Modal from '../../components/Modal'
import Panel from '../../components/Panel'
import ServiceRequestForm from '../../components/ServiceRequestForm'
import { useRequest } from '../../hooks/useRequest'
import { useSubmit } from '../../hooks/useSubmit'
import { useToast } from '../../hooks/useToast'
import t from '../../i18n'
import { getOwnBusiness, updateOwnBusiness } from '../../services/portalService'

export default function MyBusiness() {
  const { data: business, error, reload } = useRequest(getOwnBusiness)
  const [dialog, setDialog] = useState('')
  const notify = useToast()
  if (!business) return <LoadState error={error} onRetry={reload} />

  const close = () => setDialog('')
  const saved = (message) => () => {
    close()
    notify(message)
    reload()
  }

  return (
    <>
      <h1 className="text-2xl font-semibold">{t.nav.myBusiness}</h1>
      <div className="mt-6 grid items-start gap-6 lg:grid-cols-2">
        <Panel
          title={t.information}
          action={
            <button type="button" onClick={() => setDialog('request')} className={secondaryButton}>
              <Send size={16} aria-hidden="true" />
              {t.requestChange}
            </button>
          }
        >
          <DetailRows
            labels={t.businessFields}
            rows={{
              name: business.name,
              registrationNumber: business.registrationNumber,
              sector: business.sector,
              municipality: business.municipality,
              businessSize: business.businessSize && `${business.businessSize} ${t.employeesUnit}`,
            }}
          />
          <p className="mt-4 text-sm text-slate-600">{t.requestChangeText}</p>
        </Panel>
        <Panel
          title={t.contactDetails}
          action={
            <button type="button" onClick={() => setDialog('contact')} className={secondaryButton}>
              <Pencil size={16} aria-hidden="true" />
              {t.edit}
            </button>
          }
        >
          <DetailRows
            labels={t.businessFields}
            rows={{ address: business.address, phone: business.phone, email: business.email }}
          />
        </Panel>
        <Panel title={t.contacts}>
          {business.contacts.length === 0 && (
            <p className="text-sm text-slate-600">{t.noContacts}</p>
          )}
          <ul className="divide-y divide-slate-200">
            {business.contacts.map(({ id, fullName, position, phone, email }) => (
              <li key={id} className="py-3 text-sm break-words first:pt-0 last:pb-0">
                <p className="font-medium">{fullName}</p>
                <p className="text-slate-600">
                  {[position, phone, email].filter(Boolean).join(' · ')}
                </p>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
      {dialog === 'contact' && (
        <ContactDetailsForm business={business} onClose={close} onSaved={saved(t.changesSaved)} />
      )}
      {dialog === 'request' && (
        <ServiceRequestForm
          record={{ requestType: 'Business Information', subject: t.requestChangeSubject }}
          onClose={close}
          onSaved={saved(t.requestCreated)}
        />
      )}
    </>
  )
}

function ContactDetailsForm({ business, onClose, onSaved }) {
  const { onSubmit, submitting, error, fields } = useSubmit(async (values) => {
    await updateOwnBusiness(values)
    onSaved()
  })
  const field = (name) => ({
    name,
    label: t.businessFields[name],
    defaultValue: business[name] ?? '',
    error: fields[name],
  })

  return (
    <Modal title={t.contactDetails} onClose={onClose}>
      <form onSubmit={onSubmit} className="space-y-4">
        <Field {...field('address')} as="textarea" rows={2} maxLength={1000} />
        <Field {...field('phone')} type="tel" maxLength={50} />
        <Field {...field('email')} type="email" maxLength={150} />
        <FormError>{error}</FormError>
        <FormActions submitting={submitting} onCancel={onClose} />
      </form>
    </Modal>
  )
}
