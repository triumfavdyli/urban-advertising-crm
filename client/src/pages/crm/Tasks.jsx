import { Check, CircleAlert, RotateCcw } from 'lucide-react'
import { useState } from 'react'
import Badge from '../../components/Badge'
import BusinessLink from '../../components/BusinessLink'
import { secondaryButton } from '../../components/buttonStyles'
import ConfirmDialog from '../../components/ConfirmDialog'
import FilterSelect from '../../components/FilterSelect'
import FormError from '../../components/FormError'
import LoadState from '../../components/LoadState'
import PageHeader from '../../components/PageHeader'
import Pagination from '../../components/Pagination'
import ResultsBar from '../../components/ResultsBar'
import RowActions from '../../components/RowActions'
import SearchForm from '../../components/SearchForm'
import TaskForm from '../../components/TaskForm'
import { useAuth } from '../../hooks/useAuth'
import { useRecordPage } from '../../hooks/useRecordPage'
import { useRequest } from '../../hooks/useRequest'
import { formatDateTime } from '../../i18n/format'
import t from '../../i18n'
import { dueParams } from '../../services/dueFilters'
import { errorText } from '../../services/errors'
import { getFormOptions, taskApi } from '../../services/recordService'

const STATUS_COLORS = { 'In Progress': 'blue', Completed: 'green' }

const loadTasks = ({ due, ...filters }) => taskApi.list({ ...filters, ...dueParams(due) })

export default function Tasks() {
  const { user } = useAuth()
  const page = useRecordPage(loadTasks)
  const { data, filters, setFilter } = page
  const { data: options } = useRequest(getFormOptions)
  const [statusError, setStatusError] = useState('')

  async function toggle(task) {
    const done = task.status === 'Completed'
    setStatusError('')
    try {
      await taskApi.setStatus(task.id, done ? 'Pending' : 'Completed')
      page.finish(done ? t.taskReopened : t.taskCompleted)
    } catch (error) {
      setStatusError(errorText(error))
    }
  }

  const selects = [
    ['status', t.status, Object.entries(t.taskStatuses)],
    ['priority', t.priority, Object.entries(t.priorities)],
    ['due', t.taskFields.dueDate, Object.entries(t.dueFilters)],
  ]
  if (user.role === 'admin') {
    const employees = options?.employees ?? []
    selects.push([
      'assignedUserId',
      t.taskFields.assignedUserId,
      employees.map(({ id, fullName }) => [String(id), fullName]),
    ])
  }

  return (
    <>
      <PageHeader
        title={t.nav.tasks}
        actionLabel={t.newTask}
        onAction={() => page.setEditing({})}
      />
      <div className="mt-6 space-y-3">
        <SearchForm
          label={t.searchTasks}
          value={filters.search}
          onSearch={(value) => setFilter('search', value)}
        />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {selects.map(([name, label, values]) => (
            <FilterSelect
              key={name}
              label={label}
              value={filters[name]}
              options={values}
              onChange={(value) => setFilter(name, value)}
            />
          ))}
        </div>
      </div>

      <div className="mt-6">
        {!data ? (
          <LoadState error={page.error} onRetry={page.reload} />
        ) : (
          <div aria-busy={page.loading} className={page.loading ? 'opacity-60' : ''}>
            <ResultsBar total={data.total} filters={filters} onClear={page.clearFilters} />
            <FormError>{statusError}</FormError>
            <ul className="mt-3 divide-y divide-slate-200 rounded-lg border border-slate-200 bg-surface">
              {data.items.map((task) => (
                <TaskRow
                  key={task.id}
                  task={task}
                  isSelected={String(task.id) === filters.id}
                  onToggle={() => toggle(task)}
                  onEdit={() => page.setEditing(task)}
                  onDelete={() => page.setDeleting(task)}
                />
              ))}
              {data.items.length === 0 && (
                <li className="p-6 text-slate-600">
                  {filters.id
                    ? t.errors.RECORD_NOT_FOUND
                    : Object.keys(filters).length
                      ? t.noMatches
                      : t.noTasksYet}
                </li>
              )}
            </ul>
            <Pagination
              page={data.page}
              pageCount={data.pageCount}
              onChange={(value) => setFilter('page', String(value))}
            />
          </div>
        )}
      </div>

      {page.editing && (
        <TaskForm
          task={page.editing}
          onClose={() => page.setEditing(null)}
          onSaved={() => page.finish(page.editing.id ? t.changesSaved : t.taskCreated)}
        />
      )}
      {page.deleting && (
        <ConfirmDialog
          title={t.deleteTask}
          message={`${page.deleting.title}: ${t.deleteTaskText}`}
          confirmLabel={t.delete}
          onClose={() => page.setDeleting(null)}
          onConfirm={async () => {
            await taskApi.remove(page.deleting.id)
            page.finish(t.taskDeleted)
          }}
        />
      )}
    </>
  )
}

function TaskRow({ task, isSelected, onToggle, onEdit, onDelete }) {
  const done = task.status === 'Completed'
  return (
    <li
      className={`flex flex-wrap items-start justify-between gap-3 border-l-4 px-4 py-3 text-sm ${
        task.overdue ? 'border-l-red-700' : isSelected ? 'border-l-blue-700' : 'border-l-transparent'
      } ${isSelected ? 'bg-blue-50' : ''}`}
    >
      <div className="min-w-0 flex-1 basis-60 break-words">
        <p className="flex flex-wrap items-center gap-2 font-medium">
          <span className={done ? `line-through ${isSelected ? 'text-slate-600' : 'text-slate-500'}` : ''}>{task.title}</span>
          <Badge color={STATUS_COLORS[task.status]}>{t.taskStatuses[task.status]}</Badge>
          <Badge color={task.priority === 'High' ? 'red' : 'neutral'}>
            {t.priority}: {t.priorities[task.priority]}
          </Badge>
        </p>
        {task.description && (
          <p className="mt-1 whitespace-pre-line text-slate-700">{task.description}</p>
        )}
        <p className="mt-1 text-slate-600">
          {task.business && (
            <>
              <BusinessLink business={task.business} />
              {' · '}
            </>
          )}
          {task.contact && `${task.contact.fullName} · `}
          {task.assignedUser.fullName}
        </p>
        <p
          className={`mt-1 flex flex-wrap items-center gap-1 ${
            task.overdue ? 'font-medium text-red-700' : 'text-slate-600'
          }`}
        >
          {task.overdue && <CircleAlert size={14} aria-hidden="true" />}
          {t.taskFields.dueDate}: {formatDateTime(task.dueDate)}
          {task.overdue && ` · ${t.overdue}`}
        </p>
      </div>
      <div className="flex items-center gap-1">
        <button type="button" onClick={onToggle} className={secondaryButton}>
          {done ? (
            <RotateCcw size={16} aria-hidden="true" />
          ) : (
            <Check size={16} aria-hidden="true" />
          )}
          {done ? t.reopen : t.complete}
        </button>
        <RowActions name={task.title} onEdit={onEdit} onDelete={onDelete} />
      </div>
    </li>
  )
}
