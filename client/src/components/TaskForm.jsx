import { fromInputDateTime, toInputDateTime } from '../i18n/format'
import t from '../i18n'
import { taskApi } from '../services/recordService'
import BusinessContactFields from './BusinessContactFields'
import EmployeeField from './EmployeeField'
import Field from './Field'
import Options from './Options'
import RecordFormModal from './RecordFormModal'

const toId = (value) => Number(value) || null

export default function TaskForm({ task, onClose, onSaved }) {
  async function save(values) {
    await taskApi.save(task.id, {
      ...values,
      businessId: toId(values.businessId),
      contactId: toId(values.contactId),
      assignedUserId: toId(values.assignedUserId),
      dueDate: fromInputDateTime(values.dueDate),
    })
    onSaved()
  }

  return (
    <RecordFormModal
      title={task.id ? t.editTask : t.newTask}
      labels={t.taskFields}
      defaults={{
        priority: 'Medium',
        status: 'Pending',
        ...task,
        dueDate: task.dueDate && toInputDateTime(task.dueDate),
      }}
      onSave={save}
      onClose={onClose}
    >
      {({ options, field }) => (
        <>
          <Field {...field('title')} required maxLength={200} />
          <Field {...field('description')} as="textarea" rows={3} maxLength={5000} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field {...field('dueDate')} type="datetime-local" required />
            <EmployeeField
              {...field('assignedUserId')}
              employees={options.employees}
              current={task.assignedUser}
              required
            />
            <Field {...field('priority')} as="select" required>
              <Options labels={t.priorities} />
            </Field>
            <Field {...field('status')} as="select" required>
              <Options labels={t.taskStatuses} />
            </Field>
          </div>
          <BusinessContactFields field={field} businesses={options.businesses} record={task} />
        </>
      )}
    </RecordFormModal>
  )
}
