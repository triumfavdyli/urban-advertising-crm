import { useAuth } from '../hooks/useAuth'
import t from '../i18n'
import { projectApi } from '../services/recordService'
import EmployeeField from './EmployeeField'
import Field from './Field'
import Options from './Options'
import RecordFormModal from './RecordFormModal'

export default function ProjectForm({ record, onClose, onSaved }) {
  const { user } = useAuth()

  async function save(values) {
    await projectApi.save(record.id, {
      ...values,
      businessId: record.id ? record.businessId : Number(values.businessId),
      assignedEmployeeId: Number(values.assignedEmployeeId) || null,
      startDate: values.startDate || null,
      deadline: values.deadline || null,
      progress: Number(values.progress),
    })
    onSaved()
  }

  const canUse = (business) =>
    business.status === 'Active Client' &&
    (user.role === 'admin' || business.assignedEmployeeId === user.id)

  return (
    <RecordFormModal
      title={record.id ? t.editProject : t.newProject}
      labels={t.projectFields}
      defaults={{ status: 'Planned', progress: 0, ...record }}
      onSave={save}
      onClose={onClose}
    >
      {({ options, field }) => (
        <>
          <Field {...field('name')} required maxLength={200} />
          {record.id ? (
            <p className="text-sm font-medium">{record.business.name}</p>
          ) : (
            <Field {...field('businessId')} as="select" required hint={t.projectBusinessHint}>
              <option value="">{t.choose}</option>
              {options.businesses.filter(canUse).map((business) => (
                <option key={business.id} value={business.id}>
                  {business.name}
                </option>
              ))}
            </Field>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field {...field('startDate')} type="date" />
            <Field {...field('deadline')} type="date" />
            <Field {...field('status')} as="select" required>
              <Options labels={t.projectStatuses} />
            </Field>
            <Field {...field('progress')} type="number" min="0" max="100" step="1" required />
          </div>
          <EmployeeField
            {...field('assignedEmployeeId')}
            employees={options.employees}
            current={record.assignedEmployee}
            emptyLabel={t.sameAsBusiness}
          />
          <Field
            {...field('description')}
            as="textarea"
            rows={4}
            maxLength={5000}
            hint={t.visibleToClient}
          />
        </>
      )}
    </RecordFormModal>
  )
}
