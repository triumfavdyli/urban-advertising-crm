import DetailRows from '../../components/DetailRows'
import Field from '../../components/Field'
import FormError from '../../components/FormError'
import LoadState from '../../components/LoadState'
import Panel from '../../components/Panel'
import PasswordForm from '../../components/PasswordForm'
import SaveButton from '../../components/SaveButton'
import { useAuth } from '../../hooks/useAuth'
import { useRequest } from '../../hooks/useRequest'
import { useSubmit } from '../../hooks/useSubmit'
import { useToast } from '../../hooks/useToast'
import { formatDate } from '../../i18n/format'
import t from '../../i18n'
import { changePassword, getOwnProfile, updateOwnProfile } from '../../services/portalService'

export default function MyProfile() {
  const { data: profile, error, reload } = useRequest(getOwnProfile)
  if (!profile) return <LoadState error={error} onRetry={reload} />

  return (
    <>
      <h1 className="text-2xl font-semibold">{t.nav.myProfile}</h1>
      <div className="mt-6 grid items-start gap-6 lg:grid-cols-2">
        <Panel title={t.accountInfo}>
          <DetailRows
            labels={{ ...t.accountFields, createdAt: t.businessFields.createdAt }}
            rows={{
              email: profile.email,
              role: t.roles[profile.role],
              createdAt: formatDate(profile.createdAt),
            }}
          />
          <NameForm profile={profile} />
        </Panel>
        <Panel title={t.changePassword}>
          <PasswordForm save={changePassword} />
        </Panel>
      </div>
    </>
  )
}

function NameForm({ profile }) {
  const { setUser } = useAuth()
  const notify = useToast()
  const { onSubmit, submitting, error, fields } = useSubmit(async (values) => {
    setUser(await updateOwnProfile(values))
    notify(t.changesSaved)
  })
  return (
    <form onSubmit={onSubmit} className="mt-5 space-y-4 border-t border-slate-200 pt-5">
      <Field
        name="fullName"
        label={t.accountFields.fullName}
        defaultValue={profile.fullName}
        error={fields.fullName}
        required
        minLength={2}
        maxLength={150}
        autoComplete="name"
      />
      <FormError>{error}</FormError>
      <SaveButton submitting={submitting} />
      <p className="text-sm text-slate-600">{t.emailChangeText}</p>
    </form>
  )
}
