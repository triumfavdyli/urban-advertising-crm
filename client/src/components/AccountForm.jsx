import { useSubmit } from '../hooks/useSubmit'
import t from '../i18n'
import { createAccount, updateAccount } from '../services/accountService'
import Field from './Field'
import FormActions from './FormActions'
import FormError from './FormError'
import Modal from './Modal'

export default function AccountForm({ role, account, businessId, ownAccount, onClose, onSaved }) {
  const { onSubmit, submitting, error, fields } = useSubmit(async (values) => {
    if (account) {
      await updateAccount(account.id, values)
    } else {
      const { referralCode, ...rest } = values
      await createAccount(role, {
        ...rest,
        ...(referralCode && { referralCode }), 
        ...(businessId && { businessId }),
      })
    }
    onSaved()
  })
  const details = { ...account, ...account?.partner }
  const field = (name) => ({
    name,
    label: t.accountFields[name],
    defaultValue: details[name] ?? '',
    error: fields[name],
  })
  const isStaff = role === 'admin' || role === 'employee'

  return (
    <Modal
      title={account ? t.editAccount : `${t.newAccount}: ${t.roles[role]}`}
      onClose={onClose}
    >
      <form onSubmit={onSubmit} className="space-y-4">
        <Field {...field('fullName')} required minLength={2} maxLength={150} />
        <Field {...field('email')} type="email" required maxLength={150} autoComplete="off" />
        <Field
          {...field('password')}
          type="password"
          required={!account}
          minLength={8}
          maxLength={72}
          autoComplete="new-password"
          hint={account ? t.keepPassword : t.fieldHints.password}
        />
        {account && isStaff && !ownAccount && (
          <Field {...field('role')} as="select">
            <option value="employee">{t.roles.employee}</option>
            <option value="admin">{t.roles.admin}</option>
          </Field>
        )}
        {role === 'partner' && (
          <>
            {!account && (
              <Field {...field('referralCode')} maxLength={50} hint={t.fieldHints.referralCode} />
            )}
            <Field {...field('companyName')} maxLength={200} />
            <Field {...field('phone')} type="tel" maxLength={50} />
            <Field {...field('notes')} as="textarea" rows={3} maxLength={5000} />
          </>
        )}
        <FormError>{error}</FormError>
        <FormActions submitting={submitting} onCancel={onClose} />
      </form>
    </Modal>
  )
}
