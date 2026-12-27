import { Link } from 'react-router-dom'
import BusinessLink from '../../components/BusinessLink'
import Deadline from '../../components/Deadline'
import ProgressBar from '../../components/ProgressBar'
import ProjectForm from '../../components/ProjectForm'
import RecordListPage from '../../components/RecordListPage'
import { ProjectBadge } from '../../components/statusBadges'
import { useAuth } from '../../hooks/useAuth'
import { useRecordPage } from '../../hooks/useRecordPage'
import { useRequest } from '../../hooks/useRequest'
import t from '../../i18n'
import { getFormOptions, projectApi } from '../../services/recordService'

export default function Projects() {
  const { user } = useAuth()
  const page = useRecordPage(projectApi.list)
  const { data: options } = useRequest(getFormOptions)

  const selects = [
    ['status', t.status, Object.entries(t.projectStatuses)],
    [
      'businessId',
      t.business,
      (options?.businesses ?? []).map(({ id, name }) => [String(id), name]),
    ],
  ]
  if (user.role === 'admin') {
    selects.push([
      'assignedEmployeeId',
      t.assignedEmployee,
      (options?.employees ?? []).map(({ id, fullName }) => [String(id), fullName]),
    ])
  }

  return (
    <>
      <RecordListPage
        page={page}
        title={t.nav.projects}
        actionLabel={t.newProject}
        searchLabel={t.searchProjects}
        selects={selects}
        emptyText={t.noProjects}
        noMatchesText={t.noMatches}
        renderItem={(project) => (
          <>
            <div className="min-w-0 flex-1 basis-60 break-words">
              <Link
                to={`/crm/projects/${project.id}`}
                className="font-medium text-blue-800 hover:underline"
              >
                {project.name}
              </Link>
              <p className="text-slate-600">
                <BusinessLink business={project.business} /> · {project.assignedEmployee.fullName}
              </p>
              <Deadline date={project.deadline} late={project.overdue} lateText={t.late} />
            </div>
            <div className="flex w-full flex-col gap-2 sm:w-44 sm:items-end">
              <ProjectBadge status={project.status} />
              <div className="w-full">
                <ProgressBar value={project.progress} />
              </div>
            </div>
          </>
        )}
      />
      {page.editing && (
        <ProjectForm
          record={page.editing}
          onClose={() => page.setEditing(null)}
          onSaved={() => page.finish(t.projectCreated)}
        />
      )}
    </>
  )
}
