import { useState } from 'react'
import BusinessLink from '../../components/BusinessLink'
import ConfirmDialog from '../../components/ConfirmDialog'
import FilterSelect from '../../components/FilterSelect'
import FormError from '../../components/FormError'
import LeadForm from '../../components/LeadForm'
import LoadState from '../../components/LoadState'
import Options from '../../components/Options'
import PageHeader from '../../components/PageHeader'
import ResultsBar from '../../components/ResultsBar'
import RowActions from '../../components/RowActions'
import SearchForm from '../../components/SearchForm'
import { useAuth } from '../../hooks/useAuth'
import { useRecordPage } from '../../hooks/useRecordPage'
import { useRequest } from '../../hooks/useRequest'
import { formatMoney } from '../../i18n/format'
import t from '../../i18n'
import { errorText } from '../../services/errors'
import { getFormOptions, leadApi } from '../../services/recordService'

const STATUSES = Object.keys(t.leadStatuses)
const titleOf = (lead) => lead.title ?? lead.business.name

export default function Leads() {
  const { user } = useAuth()
  const page = useRecordPage(leadApi.list)
  const { data, filters, setFilter } = page
  const { data: options } = useRequest(getFormOptions)
  const [winning, setWinning] = useState(null)
  const [moveError, setMoveError] = useState('')

  async function move(lead, status) {
    if (status === lead.status) return
    setMoveError('')
    if (status === 'Won') {
      setWinning(lead)
      return
    }
    try {
      await leadApi.setStatus(lead.id, status)
      page.finish(t.statusChanged)
    } catch (error) {
      setMoveError(errorText(error))
    }
  }

  const columns = filters.status ? [filters.status] : STATUSES

  return (
    <>
      <PageHeader
        title={t.nav.leads}
        actionLabel={t.newLead}
        onAction={() => page.setEditing({})}
      />
      <div className="mt-6 space-y-3">
        <SearchForm
          label={t.searchLeads}
          value={filters.search}
          onSearch={(value) => setFilter('search', value)}
        />
        <div className="grid gap-3 sm:grid-cols-3">
          <FilterSelect
            label={t.status}
            value={filters.status}
            options={Object.entries(t.leadStatuses)}
            onChange={(value) => setFilter('status', value)}
          />
          <FilterSelect
            label={t.source}
            value={filters.source}
            options={Object.entries(t.businessSources)}
            onChange={(value) => setFilter('source', value)}
          />
          {user.role === 'admin' && (
            <FilterSelect
              label={t.assignedEmployee}
              value={filters.assignedEmployeeId}
              options={(options?.employees ?? []).map(({ id, fullName }) => [
                String(id),
                fullName,
              ])}
              onChange={(value) => setFilter('assignedEmployeeId', value)}
            />
          )}
        </div>
      </div>

      <div className="mt-6">
        {!data ? (
          <LoadState error={page.error} onRetry={page.reload} />
        ) : (
          <>
            <ResultsBar total={data.total} filters={filters} onClear={page.clearFilters} />
            {data.total > data.items.length && (
              <p className="mt-2 text-sm text-slate-600">{t.tooManyLeads}</p>
            )}
            <FormError>{moveError}</FormError>
            <div
              aria-busy={page.loading}
              className={`mt-3 flex gap-4 overflow-x-auto pb-4 ${page.loading ? 'opacity-60' : ''}`}
            >
              {columns.map((status) => (
                <PipelineColumn
                  key={status}
                  status={status}
                  leads={data.items.filter((lead) => lead.status === status)}
                  onDropLead={(id) =>
                    move(
                      data.items.find((lead) => lead.id === id),
                      status,
                    )
                  }
                >
                  {(lead) => (
                    <LeadCard
                      key={lead.id}
                      lead={lead}
                      onMove={(next) => move(lead, next)}
                      onEdit={() => page.setEditing(lead)}
                      onDelete={() => page.setDeleting(lead)}
                    />
                  )}
                </PipelineColumn>
              ))}
            </div>
          </>
        )}
      </div>

      {page.editing && (
        <LeadForm
          lead={page.editing}
          onClose={() => page.setEditing(null)}
          onSaved={() => page.finish(page.editing.id ? t.changesSaved : t.leadCreated)}
        />
      )}
      {page.deleting && (
        <ConfirmDialog
          title={t.deleteLead}
          message={`${titleOf(page.deleting)}: ${t.deleteLeadText}`}
          confirmLabel={t.delete}
          onClose={() => page.setDeleting(null)}
          onConfirm={async () => {
            await leadApi.remove(page.deleting.id)
            page.finish(t.leadDeleted)
          }}
        />
      )}
      {winning && (
        <ConfirmDialog
          title={t.winLead}
          message={`${winning.business.name}: ${t.winLeadText}`}
          confirmLabel={t.confirm}
          danger={false}
          onClose={() => setWinning(null)}
          onConfirm={async () => {
            await leadApi.setStatus(winning.id, 'Won')
            setWinning(null)
            page.finish(t.leadWon)
          }}
        />
      )}
    </>
  )
}

function PipelineColumn({ status, leads, onDropLead, children }) {
  const [over, setOver] = useState(false)
  const value = leads.reduce((sum, lead) => sum + Number(lead.estimatedValue ?? 0), 0)

  function handleDrop(event) {
    event.preventDefault()
    setOver(false)
    const id = Number(event.dataTransfer.getData('text/plain'))
    if (id) onDropLead(id)
  }

  return (
    <section
      aria-label={t.leadStatuses[status]}
      onDragOver={(event) => {
        event.preventDefault()
        setOver(true)
      }}
      onDragLeave={() => setOver(false)}
      onDrop={handleDrop}
      className={`w-72 shrink-0 rounded-lg p-3 ${over ? 'bg-blue-100' : 'bg-slate-100'}`}
    >
      <h2 className="flex items-center justify-between text-sm font-semibold">
        {t.leadStatuses[status]}
        <span className="font-normal text-slate-600">{leads.length}</span>
      </h2>
      <p className="text-sm text-slate-600">{formatMoney(value)}</p>
      <ul className="mt-3 space-y-3">{leads.map(children)}</ul>
    </section>
  )
}

function LeadCard({ lead, onMove, onEdit, onDelete }) {
  return (
    <li
      draggable
      onDragStart={(event) => event.dataTransfer.setData('text/plain', String(lead.id))}
      className="cursor-grab rounded-md border border-slate-200 bg-surface p-3 text-sm break-words"
    >
      {lead.title && <p className="font-medium">{lead.title}</p>}
      <p className={lead.title ? '' : 'font-medium'}>
        <BusinessLink business={lead.business} />
      </p>
      {lead.contact && <p className="text-slate-600">{lead.contact.fullName}</p>}
      {lead.description && <p className="mt-1 line-clamp-3 text-slate-600">{lead.description}</p>}
      <p className="mt-1 text-slate-600">
        {[
          lead.estimatedValue && formatMoney(lead.estimatedValue),
          t.businessSources[lead.source],
          lead.assignedEmployee.fullName,
        ]
          .filter(Boolean)
          .join(' · ')}
      </p>
      <div className="mt-2 flex items-center gap-1">
        <select
          aria-label={`${t.status}: ${titleOf(lead)}`}
          value={lead.status}
          onChange={(event) => onMove(event.target.value)}
          className="min-w-0 flex-1 rounded-md border border-slate-300 bg-surface px-2 py-1.5"
        >
          <Options labels={t.leadStatuses} />
        </select>
        <RowActions name={titleOf(lead)} onEdit={onEdit} onDelete={onDelete} />
      </div>
    </li>
  )
}
