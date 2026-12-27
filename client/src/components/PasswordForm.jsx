import { useRef } from 'react'
import { useSubmit } from '../hooks/useSubmit'
import { useToast } from '../hooks/useToast'
import t from '../i18n'
import Field from './Field'
import FormError from './FormError'
import SaveButton from './SaveButton'

export default function PasswordForm({ save }) {
  const form = useRef(null)
  const notify = useToast()
  const { onSubmit, submitting, error, fields } = useSubmit(
    async ({ currentPassword, newPassword }) => {
      await save({ currentPassword, newPassword })
      form.current.reset()
      notify(t.passwordChanged)
    },
  )
  const field = (name) => ({
    name,
    label: t.passwordFields[name],
    error: fields[name],
    type: 'password',
    required: true,
    maxLength: 72,
  })

  function compare() {
    const { newPassword, repeatPassword } = form.current.elements
    repeatPassword.setCustomValidity(
      newPassword.value === repeatPassword.value ? '' : t.passwordsDiffer,
    )
  }

  return (
    <form ref={form} onSubmit={onSubmit} onInput={compare} className="space-y-4">
      <Field {...field('currentPassword')} autoComplete="current-password" />
      <Field
        {...field('newPassword')}
        minLength={8}
        hint={t.fieldHints.password}
        autoComplete="new-password"
      />
      <Field {...field('repeatPassword')} autoComplete="new-password" />
      <FormError>{error}</FormError>
      <SaveButton submitting={submitting} />
      <p className="text-sm text-slate-600">{t.passwordChangeText}</p>
    </form>
  )
}
