import { useAuth } from '../hooks/useAuth'
import t from '../i18n'
import Field from './Field'

export default function EmployeeField({ employees, current, emptyLabel = t.choose, ...props }) {
  const { user } = useAuth()
  if (user.role !== 'admin') return null

  const choices =
    current && !employees.some((employee) => employee.id === current.id)
      ? [current, ...employees]
      : employees

  return (
    <Field {...props} as="select">
      <option value="">{emptyLabel}</option>
      {choices.map((employee) => (
        <option key={employee.id} value={employee.id}>
          {employee.fullName}
        </option>
      ))}
    </Field>
  )
}
