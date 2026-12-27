import { Building2, CircleAlert, FolderKanban, Handshake, ListTodo, Target } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import ActivityList from '../../components/ActivityList'
import Panel from '../../components/Panel'
import StatCard from '../../components/StatCard'
import StatusChart from '../../components/StatusChart'
import TaskList from '../../components/TaskList'
import t from '../../i18n'
import { getDashboard } from '../../services/dashboardService'

export default function Dashboard() {
  const [data, setData] = useState(null)
  const [failed, setFailed] = useState(false)

  function load() {
    getDashboard().then(setData, () => setFailed(true))
  }
  useEffect(load, [])

  function retry() {
    setFailed(false)
    load()
  }

  if (failed) {
    return (
      <div role="alert">
        <p>{t.loadError}</p>
        <button
          type="button"
          onClick={retry}
          className="mt-3 rounded-md bg-primary px-4 py-2 text-white hover:bg-primary-hover"
        >
          {t.tryAgain}
        </button>
      </div>
    )
  }
  if (!data) return <p>{t.loading}</p>

  const { totals } = data
  const seesAll = data.scope === 'all'

  return (
    <>
      <h1 className="text-2xl font-semibold">{t.nav.dashboard}</h1>
      <p className="mt-1 text-slate-600">{seesAll ? t.scopeAll : t.scopeAssigned}</p>

      <dl className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
        <StatCard label={t.totals.businesses} value={totals.businesses} icon={Building2} />
        <StatCard label={t.totals.activeClients} value={totals.activeClients} icon={Handshake} />
        <StatCard label={t.totals.leads} value={totals.leads} icon={Target} />
        <StatCard
          label={t.totals.activeProjects}
          value={totals.activeProjects}
          icon={FolderKanban}
        />
        <StatCard label={t.totals.pendingTasks} value={totals.pendingTasks} icon={ListTodo} />
        <StatCard
          label={t.totals.overdueTasks}
          value={totals.overdueTasks}
          icon={CircleAlert}
          alert={totals.overdueTasks > 0}
        />
      </dl>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Panel title={t.businessesByStatus} action={<ViewAll to="/crm/businesses" />}>
          <StatusChart
            title={t.businessesByStatus}
            rows={data.businessesByStatus}
            labels={t.businessStatuses}
          />
        </Panel>
        <Panel title={t.leadsByStatus} action={<ViewAll to="/crm/leads" />}>
          <StatusChart title={t.leadsByStatus} rows={data.leadsByStatus} labels={t.leadStatuses} />
        </Panel>
        <Panel title={t.recentActivities} action={<ViewAll to="/crm/activities" />}>
          <ActivityList activities={data.recentActivities} />
        </Panel>
        <Panel title={t.openTasks} action={<ViewAll to="/crm/tasks" />}>
          <TaskList tasks={data.openTasks} showAssignee={seesAll} />
        </Panel>
      </div>
    </>
  )
}

function ViewAll({ to }) {
  return (
    <Link to={to} className="text-sm text-blue-800 hover:underline">
      {t.viewAll}
    </Link>
  )
}
