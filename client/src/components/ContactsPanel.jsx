import { Plus } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useSubmit } from '../hooks/useSubmit'
import { useToast } from '../hooks/useToast'
import t from '../i18n'
import { deleteContact, saveContact } from '../services/businessService'
import { secondaryButton } from './buttonStyles'
import ConfirmDialog from './ConfirmDialog'
import Field from './Field'
import FormActions from './FormActions'
import FormError from './FormError'
import Modal from './Modal'
import Panel from './Panel'
import RowActions from './RowActions'

export default function ContactsPanel({ businessId, contacts, onChanged }) {
  const [editing, setEditing] = useState(null)
  const [deleting, setDeleting] = useState(null)
  const notify = useToast()

  function finish(message) {
    setEditing(null)
    setDeleting(null)
    notify(message)
    onChanged()
  }

  return (
    <Panel
      title={t.contacts}
      action={
        <button type="button" onClick={() => setEditing({})} className={secondaryButton}>
          <Plus size={16} aria-hidden="true" />
          {t.addContact}
        </button>
      }
    >
      {contacts.length === 0 ? (
        <p className="text-sm text-slate-600">{t.noContacts}</p>
      ) : (
        <ul className="divide-y divide-slate-200">
          {contacts.map((contact) => (
            <li key={contact.id} className="flex justify-between gap-3 py-3 first:pt-0 last:pb-0">
              <div className="min-w-0 text-sm break-words">
                <p className="font-medium">{contact.fullName}</p>
                <p className="text-slate-600">{contact.position}</p>
                <p className="text-slate-600">
                  {[contact.phone, contact.email].filter(Boolean).join(' · ')}
                </p>
                <p className="whitespace-pre-line text-slate-500">{contact.notes}</p>
                <Link
                  to={`/crm/activities?contactId=${contact.id}`}
                  className="text-blue-800 hover:underline"
                >
                  {t.contactHistory}
                </Link>
              </div>
              <div className="flex shrink-0 items-start">
                <RowActions
                  name={contact.fullName}
                  onEdit={() => setEditing(contact)}
                  onDelete={() => setDeleting(contact)}
                />
              </div>
            </li>
          ))}
        </ul>
      )}

      {editing && (
        <ContactForm
          businessId={businessId}
          contact={editing}
          onClose={() => setEditing(null)}
          onSaved={() => finish(editing.id ? t.changesSaved : t.contactAdded)}
        />
      )}
      {deleting && (
        <ConfirmDialog
          title={t.deleteContact}
          message={`${t.deleteContactText} ${deleting.fullName}?`}
          confirmLabel={t.delete}
          onClose={() => setDeleting(null)}
          onConfirm={async () => {
            await deleteContact(businessId, deleting.id)
            finish(t.contactDeleted)
          }}
        />
      )}
    </Panel>
  )
}

function ContactForm({ businessId, contact, onClose, onSaved }) {
  const { onSubmit, submitting, error, fields } = useSubmit(async (values) => {
    await saveContact(businessId, contact.id, values)
    onSaved()
  })
  const field = (name) => ({
    name,
    label: t.contactFields[name],
    defaultValue: contact[name] ?? '',
    error: fields[name],
  })

  return (
    <Modal title={contact.id ? t.editContact : t.addContact} onClose={onClose}>
      <form onSubmit={onSubmit} className="space-y-4">
        <Field {...field('fullName')} required maxLength={150} />
        <Field {...field('position')} maxLength={100} />
        <Field {...field('phone')} type="tel" maxLength={50} />
        <Field {...field('email')} type="email" maxLength={150} />
        <Field {...field('notes')} as="textarea" rows={3} maxLength={5000} />
        <FormError>{error}</FormError>
        <FormActions submitting={submitting} onCancel={onClose} />
      </form>
    </Modal>
  )
}
