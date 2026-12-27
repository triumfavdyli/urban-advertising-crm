import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth'
import t from '../../i18n'
import { errorText } from '../../services/errors'
import { HOME_BY_ROLE } from '../../services/roles'

const inputClass =
  'mt-1 w-full rounded-md border border-slate-300 bg-surface px-3 py-2 focus:outline-2 focus:outline-blue-700'

export default function Login() {
  const { user, login } = useAuth()
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  if (user) return <Navigate to={HOME_BY_ROLE[user.role]} replace />

  async function handleSubmit(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setError('')
    setSubmitting(true)
    try {
      await login(form.get('email'), form.get('password'))
    } catch (err) {
      setError(errorText(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="mx-auto mt-8 max-w-sm rounded-lg border border-slate-200 bg-surface p-6"
    >
      <h1 className="text-xl font-semibold">{t.loginTitle}</h1>
      <label className="mt-4 block text-sm font-medium">
        {t.email}
        <input name="email" type="email" autoComplete="username" required className={inputClass} />
      </label>
      <label className="mt-4 block text-sm font-medium">
        {t.password}
        <input
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className={inputClass}
        />
      </label>
      {error && (
        <p role="alert" className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={submitting}
        className="mt-6 w-full rounded-md bg-primary px-4 py-2 text-white hover:bg-primary-hover disabled:opacity-50"
      >
        {submitting ? t.loggingIn : t.logIn}
      </button>
    </form>
  )
}
