import { CircleAlert } from 'lucide-react'
import t from '../i18n'
import { formatDate } from '../i18n/format'

export default function TaskList({ tasks, showAssignee, emptyText = t.noTasks }) {
  if (tasks.length === 0) return <p className="text-sm text-slate-600">{emptyText}</p>

  return (
    <ul className="divide-y divide-slate-200">
      {tasks.map((task) => (
        <li key={task.id} className="flex justify-between gap-4 py-3 text-sm first:pt-0 last:pb-0">
          <div className="min-w-0">
            <p className="font-medium">{task.title}</p>
            <p className="text-slate-500">
              {[task.business?.name, showAssignee && task.assignedUser.fullName]
                .filter(Boolean)
                .join(' · ')}
            </p>
            <p className="text-slate-500">
              {t.taskStatuses[task.status]} · {t.priority}: {t.priorities[task.priority]}
            </p>
          </div>
          <div className="shrink-0 text-right">
            <p>{formatDate(task.dueDate)}</p>
            {task.overdue && (
              <p className="mt-0.5 flex items-center justify-end gap-1 font-medium text-red-700">
                <CircleAlert size={14} aria-hidden="true" />
                {t.overdue}
              </p>
            )}
          </div>
        </li>
      ))}
    </ul>
  )
}
