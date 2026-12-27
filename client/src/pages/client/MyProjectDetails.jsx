import Deadline from '../../components/Deadline'
import DetailRows from '../../components/DetailRows'
import Panel from '../../components/Panel'
import ProgressBar from '../../components/ProgressBar'
import RecordDetailsPage from '../../components/RecordDetailsPage'
import { ProjectBadge } from '../../components/statusBadges'
import UpdateList from '../../components/UpdateList'
import { formatDate } from '../../i18n/format'
import t from '../../i18n'
import { clientProjectApi } from '../../services/portalService'

export default function MyProjectDetails() {
  return (
    <RecordDetailsPage
      api={clientProjectApi}
      backTo="/client/projects"
      backLabel={t.nav.myProjects}
      titleOf={(project) => project.name}
      badgeOf={(project) => <ProjectBadge status={project.status} />}
    >
      {(project) => (
        <>
          <Panel title={t.information}>
            <p className="mb-1 text-sm text-slate-600">{t.progress}</p>
            <ProgressBar value={project.progress} />
            <div className="mt-4">
              <DetailRows
                labels={t.projectFields}
                rows={{
                  startDate: project.startDate && formatDate(project.startDate),
                  deadline: (
                    <Deadline
                      date={project.deadline}
                      late={project.overdue}
                      lateText={t.late}
                      dateOnly
                    />
                  ),
                  description: project.description,
                }}
              />
            </div>
          </Panel>
          <Panel title={t.updates}>
            <UpdateList updates={project.updates} />
          </Panel>
        </>
      )}
    </RecordDetailsPage>
  )
}
