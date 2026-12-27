import BusinessLink from '../../components/BusinessLink'
import Deadline from '../../components/Deadline'
import DetailRows from '../../components/DetailRows'
import Panel from '../../components/Panel'
import ProgressBar from '../../components/ProgressBar'
import ProjectForm from '../../components/ProjectForm'
import RecordDetailsPage from '../../components/RecordDetailsPage'
import { ProjectBadge } from '../../components/statusBadges'
import StatusSelect from '../../components/StatusSelect'
import { formatDate } from '../../i18n/format'
import t from '../../i18n'
import { projectApi } from '../../services/recordService'

export default function ProjectDetails() {
  return (
    <RecordDetailsPage
      api={projectApi}
      backTo="/crm/projects"
      backLabel={t.nav.projects}
      titleOf={(project) => project.name}
      badgeOf={(project) => <ProjectBadge status={project.status} />}
      form={ProjectForm}
      texts={{
        deleteTitle: t.deleteProject,
        deleteText: t.deleteProjectText,
        deleted: t.projectDeleted,
      }}
    >
      {(project, reload) => (
        <>
          <Panel title={t.information}>
            <DetailRows
              labels={t.projectFields}
              rows={{
                businessId: <BusinessLink business={project.business} />,
                assignedEmployeeId: project.assignedEmployee.fullName,
                startDate: project.startDate && formatDate(project.startDate),
                deadline: (
                  <Deadline date={project.deadline} late={project.overdue} lateText={t.late} dateOnly />
                ),
                createdAt: formatDate(project.createdAt),
                description: project.description,
              }}
            />
          </Panel>
          <Panel title={t.status}>
            <div className="space-y-5">
              <StatusSelect
                record={project}
                api={projectApi}
                labels={t.projectStatuses}
                onChanged={reload}
              />
              <div>
                <p className="mb-1 text-sm font-medium">{t.progress}</p>
                <ProgressBar value={project.progress} />
              </div>
            </div>
          </Panel>
        </>
      )}
    </RecordDetailsPage>
  )
}
