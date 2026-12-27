import { ArrowLeft, Pencil, Plus, Trash2 } from 'lucide-react'
import { useCallback, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import ActivityForm from '../../components/ActivityForm'
import ActivityList from '../../components/ActivityList'
import ApplicationForm from '../../components/ApplicationForm'
import Badge from '../../components/Badge'
import BusinessStatusBadge from '../../components/BusinessStatusBadge'
import { secondaryButton } from '../../components/buttonStyles'
import ClientAccountsPanel from '../../components/ClientAccountsPanel'
import ConfirmDialog from '../../components/ConfirmDialog'
import ContactsPanel from '../../components/ContactsPanel'
import DetailRows from '../../components/DetailRows'
import LeadForm from '../../components/LeadForm'
import LoadState from '../../components/LoadState'
import Panel from '../../components/Panel'
import ProjectForm from '../../components/ProjectForm'
import RecordList from '../../components/RecordList'
import ReferralForm from '../../components/ReferralForm'
import { ApplicationBadge, ProjectBadge, ReferralBadge } from '../../components/statusBadges'
import TaskForm from '../../components/TaskForm'
import TaskList from '../../components/TaskList'
import { useRequest } from '../../hooks/useRequest'
import { useToast } from '../../hooks/useToast'
import { formatDate, formatMoney } from '../../i18n/format'
import t from '../../i18n'
import { deleteBusiness, getBusiness } from '../../services/businessService'

export default function BusinessDetails() {
  const { id } = useParams()
  const { data, error, reload } = useRequest(useCallback(() => getBusiness(id), [id]))

  return (
    <>
      <Link
        to="/crm/businesses"
        className="inline-flex items-center gap-1 text-sm text-blue-800 hover:underline"
      >
        <ArrowLeft size={16} aria-hidden="true" />
        {t.nav.businesses}
      </Link>
      <div className="mt-3">
        {data ? (
          <Details business={data} onChanged={reload} />
        ) : (
          <LoadState error={error} onRetry={reload} />
        )}
      </div>
    </>
  )
}

function Details({ business, onChanged }) {
  const [deleting, setDeleting] = useState(false)
  const [adding, setAdding] = useState('')
  const notify = useToast()
  const navigate = useNavigate()

  const newRecord = { businessId: business.id, source: business.source }
  const addButton = (kind, label) => (
    <button type="button" onClick={() => setAdding(kind)} className={secondaryButton}>
      <Plus size={16} aria-hidden="true" />
      {label}
    </button>
  )
  const formProps = (message) => ({
    onClose: () => setAdding(''),
    onSaved: () => {
      setAdding('')
      notify(message)
      onChanged()
    },
  })

  const rows = {
    registrationNumber: business.registrationNumber,
    sector: business.sector,
    municipality: business.municipality,
    address: business.address,
    phone: business.phone,
    email: business.email,
    businessSize: business.businessSize && `${business.businessSize} ${t.employeesUnit}`,
    source: t.businessSources[business.source],
    assignedEmployeeId: business.assignedEmployee?.fullName ?? t.notAssigned,
    createdAt: formatDate(business.createdAt),
    notes: business.notes,
  }

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold break-words">{business.name}</h1>
          <BusinessStatusBadge status={business.status} />
        </div>
        <div className="flex gap-3">
          <Link to={`/crm/businesses/${business.id}/edit`} className={secondaryButton}>
            <Pencil size={16} aria-hidden="true" />
            {t.edit}
          </Link>
          <button type="button" onClick={() => setDeleting(true)} className={secondaryButton}>
            <Trash2 size={16} aria-hidden="true" />
            {t.delete}
          </button>
        </div>
      </div>

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-2">
        <Panel title={t.information}>
          <DetailRows rows={rows} labels={t.businessFields} />
        </Panel>
        <div className="grid gap-6">
          <ContactsPanel
            businessId={business.id}
            contacts={business.contacts}
            onChanged={onChanged}
          />
          <Panel title={t.lead} action={!business.lead && addButton('lead', t.newLead)}>
            <RecordList
              emptyText={t.noLead}
              items={[business.lead].filter(Boolean).map((lead) => ({
                id: lead.id,
                title: lead.title ?? business.name,
                detail: lead.estimatedValue && formatMoney(lead.estimatedValue),
                badge: <Badge>{t.leadStatuses[lead.status]}</Badge>,
              }))}
            />
          </Panel>
          <ClientAccountsPanel business={business} onChanged={onChanged} />
        </div>
        <Panel title={t.recentActivities} action={addButton('activity', t.newActivity)}>
          <ActivityList activities={business.activities} />
          {business.activities.length > 0 && (
            <Link
              to={`/crm/activities?businessId=${business.id}`}
              className="mt-4 inline-block text-sm text-blue-800 hover:underline"
            >
              {t.fullHistory}
            </Link>
          )}
        </Panel>
        <Panel title={t.nav.tasks} action={addButton('task', t.newTask)}>
          <TaskList tasks={business.tasks} showAssignee emptyText={t.noTasksYet} />
        </Panel>
        <Panel
          title={t.nav.projects}
          action={business.status === 'Active Client' && addButton('project', t.newProject)}
        >
          <RecordList
            emptyText={t.noProjects}
            items={business.projects.map((project) => ({
              id: project.id,
              to: `/crm/projects/${project.id}`,
              title: project.name,
              detail: [
                `${t.progress}: ${project.progress}%`,
                project.deadline && `${t.deadline}: ${formatDate(project.deadline)}`,
              ]
                .filter(Boolean)
                .join(' · '),
              badge: <ProjectBadge status={project.status} />,
            }))}
          />
        </Panel>
        <Panel title={t.grantApplications} action={addButton('application', t.newApplication)}>
          <RecordList
            emptyText={t.noApplications}
            items={business.grantApplications.map((application) => ({
              id: application.id,
              to: `/crm/applications/${application.id}`,
              title: application.grant.title,
              detail: application.submissionDate && formatDate(application.submissionDate),
              badge: <ApplicationBadge status={application.status} />,
            }))}
          />
        </Panel>
        <Panel title={t.partnerReferrals} action={addButton('referral', t.newReferral)}>
          <RecordList
            emptyText={t.noReferrals}
            items={business.referrals.map((referral) => ({
              id: referral.id,
              to: `/crm/referrals/${referral.id}`,
              title: referral.partner.user.fullName,
              detail: `${referral.partner.referralCode} · ${formatDate(referral.referralDate)}`,
              badge: <ReferralBadge status={referral.status} />,
            }))}
          />
        </Panel>
      </div>

      {adding === 'lead' && <LeadForm lead={newRecord} {...formProps(t.leadCreated)} />}
      {adding === 'activity' && (
        <ActivityForm activity={newRecord} {...formProps(t.activityCreated)} />
      )}
      {adding === 'task' && <TaskForm task={newRecord} {...formProps(t.taskCreated)} />}
      {adding === 'project' && (
        <ProjectForm record={newRecord} {...formProps(t.projectCreated)} />
      )}
      {adding === 'application' && (
        <ApplicationForm record={newRecord} {...formProps(t.applicationCreated)} />
      )}
      {adding === 'referral' && (
        <ReferralForm record={newRecord} {...formProps(t.referralCreated)} />
      )}
      {deleting && (
        <ConfirmDialog
          title={t.deleteBusiness}
          message={`${business.name}: ${t.deleteBusinessText}`}
          confirmLabel={t.delete}
          onClose={() => setDeleting(false)}
          onConfirm={async () => {
            await deleteBusiness(business.id)
            notify(t.businessDeleted)
            navigate('/crm/businesses', { replace: true })
          }}
        />
      )}
    </>
  )
}
