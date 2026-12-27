import { Bell, FolderKanban, HandCoins, Inbox } from 'lucide-react'
import DetailRows from '../../components/DetailRows'
import LoadState from '../../components/LoadState'
import NotificationList from '../../components/NotificationList'
import Panel from '../../components/Panel'
import RecordList from '../../components/RecordList'
import StatCard from '../../components/StatCard'
import { ApplicationBadge } from '../../components/statusBadges'
import UpdateList from '../../components/UpdateList'
import ViewAll from '../../components/ViewAll'
import { useAuth } from '../../hooks/useAuth'
import { useRequest } from '../../hooks/useRequest'
import t from '../../i18n'
import { getClientDashboard } from '../../services/portalService'

export default function ClientDashboard() {
  const { user } = useAuth()
  const { data, error, reload } = useRequest(getClientDashboard)
  if (!data) return <LoadState error={error} onRetry={reload} />

  const { business, totals } = data
  return (
    <>
      <h1 className="text-2xl font-semibold break-words">
        {t.welcome}, {business.name}
      </h1>
      <p className="mt-1 text-slate-600">{user.fullName}</p>

      <dl className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard
          label={t.totals.activeProjects}
          value={totals.activeProjects}
          icon={FolderKanban}
        />
        <StatCard label={t.grantApplications} value={totals.applications} icon={HandCoins} />
        <StatCard label={t.pendingRequests} value={totals.pendingRequests} icon={Inbox} />
        <StatCard label={t.unreadNotifications} value={totals.unreadNotifications} icon={Bell} />
      </dl>

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-2">
        <Panel title={t.nav.myBusiness} action={<ViewAll to="/client/business" label={t.details} />}>
          <DetailRows
            labels={t.businessFields}
            rows={{
              registrationNumber: business.registrationNumber,
              sector: business.sector,
              municipality: business.municipality,
              phone: business.phone,
              email: business.email,
            }}
          />
        </Panel>
        <Panel title={t.latestNotifications} action={<ViewAll to="/client/notifications" />}>
          <NotificationList notifications={data.notifications} />
        </Panel>
        <Panel title={t.recentUpdates}>
          <UpdateList updates={data.updates} showName />
        </Panel>
        <Panel title={t.grantApplications} action={<ViewAll to="/client/applications" />}>
          <RecordList
            emptyText={t.noApplications}
            items={data.applications.map((application) => ({
              id: application.id,
              to: `/client/applications/${application.id}`,
              title: application.grant.title,
              detail: application.grant.institution,
              badge: <ApplicationBadge status={application.status} />,
            }))}
          />
        </Panel>
      </div>
    </>
  )
}
