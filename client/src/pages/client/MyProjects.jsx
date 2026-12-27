import { Link } from 'react-router-dom'
import Deadline from '../../components/Deadline'
import ProgressBar from '../../components/ProgressBar'
import RecordListPage from '../../components/RecordListPage'
import { ProjectBadge } from '../../components/statusBadges'
import { useRecordPage } from '../../hooks/useRecordPage'
import t from '../../i18n'
import { clientProjectApi } from '../../services/portalService'

export default function MyProjects() {
  return (
    <RecordListPage
      page={useRecordPage(clientProjectApi.list)}
      title={t.nav.myProjects}
      searchLabel={t.searchOwnProjects}
      selects={[['status', t.status, Object.entries(t.projectStatuses)]]}
      emptyText={t.noProjects}
      noMatchesText={t.noMatches}
      renderItem={(project) => (
        <>
          <div className="min-w-0 flex-1 basis-60 break-words">
            <Link
              to={`/client/projects/${project.id}`}
              className="font-medium text-blue-800 hover:underline"
            >
              {project.name}
            </Link>
            <p>
              <Deadline date={project.deadline} late={project.overdue} lateText={t.late} />
            </p>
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
  )
}
