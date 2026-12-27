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
import {
  changePartnerPassword,
  getPartnerProfile,
  updatePartnerProfile,
} from '../../services/portalService'

export default function PartnerProfile() {
  const { data, error, reload } = useRequest(getPartnerProfile)
  if (!data) return <LoadState error={error} onRetry={reload} />

  const { user, partner } = data
  return (
    <>
      <h1 className="text-2xl font-semibold">{t.nav.myProfile}</h1>
      <div className="mt-6 grid items-start gap-6 lg:grid-cols-2">
        <Panel title={t.accountInfo}>
          <DetailRows
            labels={{ ...t.accountFields, createdAt: t.businessFields.createdAt }}
            rows={{
              email: user.email,
              role: t.roles[user.role],
              referralCode: partner.referralCode,
              createdAt: formatDate(user.createdAt),
            }}
          />
          <ProfileForm values={{ ...partner, fullName: user.fullName }} />
        </Panel>
        <Panel title={t.changePassword}>
          <PasswordForm save={changePartnerPassword} />
        </Panel>
      </div>
    </>
  )
}

function ProfileForm({ values }) {
  const { setUser } = useAuth()
  const notify = useToast()
  const { onSubmit, submitting, error, fields } = useSubmit(async (changed) => {
    const { user } = await updatePartnerProfile(changed)
    setUser(user)
    notify(t.changesSaved)
  })
  const field = (name) => ({
    name,
    label: t.accountFields[name],
    defaultValue: values[name] ?? '',
    error: fields[name],
  })

  return (
    <form onSubmit={onSubmit} className="mt-5 space-y-4 border-t border-slate-200 pt-5">
      <Field
        {...field('fullName')}
        required
        minLength={2}
        maxLength={150}
        autoComplete="name"
      />
      <Field {...field('companyName')} maxLength={200} autoComplete="organization" />
      <Field {...field('phone')} type="tel" maxLength={50} autoComplete="tel" />
      <FormError>{error}</FormError>
      <SaveButton submitting={submitting} />
      <p className="text-sm text-slate-600">{t.emailChangeText}</p>
    </form>
  )
}
