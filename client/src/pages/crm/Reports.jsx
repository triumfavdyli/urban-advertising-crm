import { Download } from 'lucide-react'
import { useCallback, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { secondaryButton } from '../../components/buttonStyles'
import Field from '../../components/Field'
import FormError from '../../components/FormError'
import LoadState from '../../components/LoadState'
import Panel from '../../components/Panel'
import StatusChart from '../../components/StatusChart'
import { useRequest } from '../../hooks/useRequest'
import { formatDate, formatMoney, formatPercent } from '../../i18n/format'
import t from '../../i18n'
import { getReports } from '../../services/dashboardService'
import { PERIODS, periodDays } from '../../services/periods'
import { saveReport } from '../../services/reportExport'

const sum = (rows) => rows.reduce((total, { count }) => total + count, 0)
const share = (part, whole) => (whole ? formatPercent(part / whole) : '–')

export default function Reports() {
  const [params, setParams] = useSearchParams()
  const from = params.get('from') ?? ''
  const to = params.get('to') ?? ''
  const wrongOrder = Boolean(from && to && from > to)
  const load = useCallback(
    () => (wrongOrder ? Promise.resolve(null) : getReports({ from: from || undefined, to: to || undefined })),
    [from, to, wrongOrder],
  )
  const { data, error, loading, reload } = useRequest(load)

  const setPeriod = (period) =>
    setParams(Object.fromEntries(Object.entries(period).filter(([, day]) => day)))

  return (
    <>
      <h1 className="text-2xl font-semibold">{t.nav.reports}</h1>
      <p className="mt-1 text-slate-600">{t.reportsText}</p>

      <div className="mt-6 flex flex-wrap items-end gap-3">
        <Field
          label={t.fromDate}
          type="date"
          name="from"
          value={from}
          onChange={({ target }) => setPeriod({ from: target.value, to })}
        />
        <Field
          label={t.toDate}
          type="date"
          name="to"
          value={to}
          onChange={({ target }) => setPeriod({ from, to: target.value })}
        />
        {PERIODS.map((name) => {
          const period = periodDays(name)
          const active = (period.from ?? '') === from && (period.to ?? '') === to
          return (
            <button
              key={name}
              type="button"
              aria-pressed={active}
              onClick={() => setPeriod(period)}
              className={`${secondaryButton} ${active ? 'border-blue-800 text-blue-800' : ''}`}
            >
              {t.periods[name]}
            </button>
          )
        })}
      </div>

      <div className="mt-6">
        {wrongOrder ? (
          <p role="alert" className="text-red-700">
            {t.periodWrong}
          </p>
        ) : !data ? (
          <LoadState error={error} onRetry={reload} />
        ) : (
          <div aria-busy={loading} className={loading ? 'opacity-60' : ''}>
            <Sections data={data} from={from} to={to} />
          </div>
        )}
      </div>
    </>
  )
}

function Sections({ data, from, to }) {
  const { leads, referrals, commissions, partners } = data
  const won = leads.find(({ status }) => status === 'Won').count
  const converted = referrals.find(({ status }) => status === 'Converted').count
  const period =
    from || to
      ? `${from ? formatDate(from) : '…'} – ${to ? formatDate(to) : '…'}`
      : t.periods.all

  const onExport = (section) => saveReport(section, data, { from, to, period }, t)

  const partnerHead = [t.partner, t.nav.referrals, t.referralStatuses.Converted]
  if (commissions) partnerHead.push(`${t.nav.commissions} (€)`)

  return (
    <div className="space-y-6">
      <Section name="businesses" onExport={onExport}>
        <CountTable
          title={t.reportTables.businesses}
          rows={data.businessesByStatus}
          labels={t.businessStatuses}
        />
        <Chart
          title={t.reportTables.sources}
          rows={data.businessesBySource}
          labels={t.businessSources}
        />
      </Section>

      <Section name="leads" onExport={onExport}>
        <CountTable title={t.reportTables.leads} rows={leads} labels={t.leadStatuses} />
        <Conversion part={won} whole={sum(leads)} text={t.leadConversionText} />
      </Section>

      <Section name="activities" onExport={onExport}>
        <Chart title={t.reportTables.activities} rows={data.activities} labels={t.activityTypes} />
        <div>
          <CountTable title={t.reportTables.tasks} rows={data.tasks} labels={t.taskStatuses} />
          <p className={`mt-3 text-sm ${data.overdueTasks ? 'text-red-700' : 'text-slate-600'}`}>
            {t.totals.overdueTasks}: {data.overdueTasks}
          </p>
        </div>
      </Section>

      <Section name="grants" onExport={onExport}>
        <Chart
          title={t.reportTables.applications}
          rows={data.applications}
          labels={t.applicationStatuses}
        />
        <CountTable
          title={t.reportTables.projects}
          rows={data.projects}
          labels={t.projectStatuses}
        />
      </Section>

      <Section name={commissions ? 'partners' : 'referrals'} onExport={onExport}>
        <div>
          <CountTable
            title={t.reportTables.referrals}
            rows={referrals}
            labels={t.referralStatuses}
          />
          <p className="mt-3 text-sm text-slate-600">
            {t.conversion}: {share(converted, sum(referrals))}
          </p>
        </div>
        {commissions && (
          <Table
            title={t.reportTables.commissions}
            head={[t.status, t.count, t.amount]}
            rows={commissions.map(({ status, count, amount }) => [
              t.commissionStatuses[status],
              count,
              formatMoney(amount),
            ])}
          />
        )}
        <div className="lg:col-span-2">
          {partners.length ? (
            <Table
              title={t.reportTables.partners}
              head={partnerHead}
              rows={partners.map((partner) => [
                partner.name,
                partner.referrals,
                partner.converted,
                ...(commissions ? [formatMoney(partner.commissions)] : []),
              ])}
            />
          ) : (
            <p className="text-sm text-slate-600">{t.noReportPartners}</p>
          )}
        </div>
      </Section>
    </div>
  )
}

function Section({ name, onExport, children }) {
  const [state, setState] = useState({ busy: false, failed: false })

  async function exportFile() {
    setState({ busy: true, failed: false })
    try {
      await onExport(name)
      setState({ busy: false, failed: false })
    } catch {
      setState({ busy: false, failed: true })
    }
  }

  return (
    <Panel
      title={t.reportSections[name]}
      action={
        <button
          type="button"
          onClick={exportFile}
          disabled={state.busy}
          aria-label={`${t.exportExcel}: ${t.reportSections[name]}`}
          className={secondaryButton}
        >
          <Download size={16} aria-hidden="true" />
          {t.exportExcel}
        </button>
      }
    >
      <FormError>{state.failed && t.exportFailed}</FormError>
      <div className="grid items-start gap-8 *:min-w-0 lg:grid-cols-2">{children}</div>
    </Panel>
  )
}

function Chart({ title, rows, labels }) {
  return (
    <div>
      <h3 className="mb-3 text-sm font-medium text-slate-600">{title}</h3>
      <StatusChart title={title} rows={rows} labels={labels} />
    </div>
  )
}

function CountTable({ title, rows, labels }) {
  const total = sum(rows)
  return (
    <Table
      title={title}
      head={[t.status, t.count, t.share]}
      rows={rows.map(({ status, count }) => [labels[status], count, share(count, total)])}
      foot={[t.total, total, '']}
    />
  )
}

function Table({ title, head, rows, foot }) {
  const align = (index) => (index ? 'pl-3 text-right tabular-nums' : 'wrap-anywhere')
  return (
    <table className="w-full text-left text-sm">
      <caption className="mb-3 text-left font-medium text-slate-600">{title}</caption>
      <thead className="border-b border-slate-300 text-slate-600">
        <tr>
          {head.map((label, index) => (
            <th key={label} scope="col" className={`py-2 font-medium ${align(index)}`}>
              {label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-200">
        {rows.map((cells, row) => (
          <tr key={row}>
            {cells.map((cell, index) => (
              <td key={head[index]} className={`py-2 ${align(index)}`}>
                {cell}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
      {foot && (
        <tfoot className="border-t border-slate-300 font-medium">
          <tr>
            {foot.map((cell, index) => (
              <td key={head[index]} className={`py-2 ${align(index)}`}>
                {cell}
              </td>
            ))}
          </tr>
        </tfoot>
      )}
    </table>
  )
}

function Conversion({ part, whole, text }) {
  return (
    <div className="rounded-md bg-slate-50 p-4">
      <p className="text-sm text-slate-600">{t.conversion}</p>
      <p className="mt-1 text-3xl font-semibold">{share(part, whole)}</p>
      <p className="mt-1 text-sm text-slate-600">
        {text}: {part} / {whole}
      </p>
    </div>
  )
}
