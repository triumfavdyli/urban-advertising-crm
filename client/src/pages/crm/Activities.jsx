import ActivityForm from '../../components/ActivityForm'
import ActivityList from '../../components/ActivityList'
import ConfirmDialog from '../../components/ConfirmDialog'
import FilterSelect from '../../components/FilterSelect'
import LoadState from '../../components/LoadState'
import PageHeader from '../../components/PageHeader'
import Pagination from '../../components/Pagination'
import ResultsBar from '../../components/ResultsBar'
import RowActions from '../../components/RowActions'
import SearchForm from '../../components/SearchForm'
import { useRecordPage } from '../../hooks/useRecordPage'
import t from '../../i18n'
import { activityApi } from '../../services/recordService'

const titleOf = (activity) => activity.title ?? t.activityTypes[activity.type]

export default function Activities() {
  const page = useRecordPage(activityApi.list)
  const { data, filters, setFilter } = page

  const first = data?.items[0]
  const historyOf =
    (filters.contactId && first?.contact?.fullName) || (filters.businessId && first?.business.name)

  return (
    <>
      <PageHeader
        title={historyOf ? `${t.nav.activities}: ${historyOf}` : t.nav.activities}
        actionLabel={t.newActivity}
        onAction={() => page.setEditing({})}
      />
      <div className="mt-6 grid gap-3 sm:grid-cols-[1fr_14rem]">
        <SearchForm
          label={t.searchActivities}
          value={filters.search}
          onSearch={(value) => setFilter('search', value)}
        />
        <FilterSelect
          label={t.activityFields.type}
          value={filters.type}
          options={Object.entries(t.activityTypes)}
          onChange={(value) => setFilter('type', value)}
        />
      </div>
      <div className="mt-6">
        {!data ? (
          <LoadState error={page.error} onRetry={page.reload} />
        ) : (
          <div aria-busy={page.loading} className={page.loading ? 'opacity-60' : ''}>
            <ResultsBar total={data.total} filters={filters} onClear={page.clearFilters} />
            <div className="mt-3 rounded-lg border border-slate-200 bg-surface p-5">
              <ActivityList
                activities={data.items}
                detailed
                renderActions={(activity) => (
                  <RowActions
                    name={titleOf(activity)}
                    onEdit={() => page.setEditing(activity)}
                    onDelete={() => page.setDeleting(activity)}
                  />
                )}
              />
            </div>
            <Pagination
              page={data.page}
              pageCount={data.pageCount}
              onChange={(value) => setFilter('page', String(value))}
            />
          </div>
        )}
      </div>

      {page.editing && (
        <ActivityForm
          activity={page.editing}
          onClose={() => page.setEditing(null)}
          onSaved={() => page.finish(page.editing.id ? t.changesSaved : t.activityCreated)}
        />
      )}
      {page.deleting && (
        <ConfirmDialog
          title={t.deleteActivity}
          message={`${titleOf(page.deleting)}: ${t.deleteActivityText}`}
          confirmLabel={t.delete}
          onClose={() => page.setDeleting(null)}
          onConfirm={async () => {
            await activityApi.remove(page.deleting.id)
            page.finish(t.activityDeleted)
          }}
        />
      )}
    </>
  )
}
