import { useCallback } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import Field from '../../components/Field'
import FormActions from '../../components/FormActions'
import FormError from '../../components/FormError'
import LoadState from '../../components/LoadState'
import { useAuth } from '../../hooks/useAuth'
import { useRequest } from '../../hooks/useRequest'
import { useSubmit } from '../../hooks/useSubmit'
import { useToast } from '../../hooks/useToast'
import t from '../../i18n'
import { getBusiness, getBusinessOptions, saveBusiness } from '../../services/businessService'

const SIZES = ['1-9', '10-49', '50-249', '250+']
const NEW_BUSINESS = { status: 'Prospect' }

export default function BusinessForm() {
  const { id } = useParams()
  const load = useCallback(
    async () => ({
      business: id ? await getBusiness(id) : NEW_BUSINESS,
      options: await getBusinessOptions(),
    }),
    [id],
  )
  const { data, error, reload } = useRequest(load)

  return (
    <>
      <h1 className="text-2xl font-semibold">{id ? t.editBusiness : t.newBusiness}</h1>
      <div className="mt-6">
        {data ? <Form id={id} {...data} /> : <LoadState error={error} onRetry={reload} />}
      </div>
    </>
  )
}

function Form({ id, business, options }) {
  const { user } = useAuth()
  const notify = useToast()
  const navigate = useNavigate()

  const { onSubmit, submitting, error, fields } = useSubmit(async (values) => {
    const saved = await saveBusiness(id, {
      ...values,
      businessSize: values.businessSize || null,
      assignedEmployeeId: Number(values.assignedEmployeeId) || null,
    })
    notify(id ? t.changesSaved : t.businessCreated)
    navigate(`/crm/businesses/${saved.id}`, { replace: true })
  })

  const field = (name) => ({
    name,
    label: t.businessFields[name],
    defaultValue: business[name] ?? '',
    error: fields[name],
  })

  const current = business.assignedEmployee
  const employees =
    current && !options.employees.some((employee) => employee.id === current.id)
      ? [current, ...options.employees]
      : options.employees

  return (
    <form
      onSubmit={onSubmit}
      className="max-w-3xl space-y-5 rounded-lg border border-slate-200 bg-surface p-5"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field {...field('name')} required maxLength={200} />
        <Field {...field('registrationNumber')} maxLength={100} />
        <Field {...field('sector')} required maxLength={100} list="sectors" />
        <Field {...field('municipality')} required maxLength={100} list="municipalities" />
        <Field {...field('phone')} type="tel" maxLength={50} />
        <Field {...field('email')} type="email" maxLength={150} />
        <Field {...field('address')} maxLength={1000} className="sm:col-span-2" />
        <Field {...field('status')} as="select" required>
          {Object.entries(t.businessStatuses).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </Field>
        <Field {...field('source')} as="select" required>
          <option value="">{t.choose}</option>
          {Object.entries(t.businessSources).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </Field>
        <Field {...field('businessSize')} as="select">
          <option value="">{t.notSpecified}</option>
          {SIZES.map((size) => (
            <option key={size} value={size}>
              {size} {t.employeesUnit}
            </option>
          ))}
        </Field>
        {user.role === 'admin' && (
          <Field {...field('assignedEmployeeId')} as="select">
            <option value="">{t.notAssigned}</option>
            {employees.map((employee) => (
              <option key={employee.id} value={employee.id}>
                {employee.fullName}
              </option>
            ))}
          </Field>
        )}
        <Field {...field('notes')} as="textarea" rows={4} maxLength={5000} className="sm:col-span-2" />
      </div>
      <datalist id="sectors">
        {options.sectors.map((value) => (
          <option key={value} value={value} />
        ))}
      </datalist>
      <datalist id="municipalities">
        {options.municipalities.map((value) => (
          <option key={value} value={value} />
        ))}
      </datalist>
      <FormError>{error}</FormError>
      <FormActions submitting={submitting} onCancel={() => navigate(-1)} />
    </form>
  )
}
