import FilterSelect from './FilterSelect'
import LoadState from './LoadState'
import PageHeader from './PageHeader'
import Pagination from './Pagination'
import ResultsBar from './ResultsBar'
import SearchForm from './SearchForm'

export default function RecordListPage({
  page,
  title,
  actionLabel,
  searchLabel,
  selects,
  emptyText,
  noMatchesText,
  notice,
  renderItem,
}) {
  const { data, filters, setFilter } = page

  return (
    <>
      <PageHeader title={title} actionLabel={actionLabel} onAction={() => page.setEditing({})} />
      <div className="mt-6 space-y-3">
        <SearchForm
          label={searchLabel}
          value={filters.search}
          onSearch={(value) => setFilter('search', value)}
        />
        <div className="grid gap-3 sm:grid-cols-3">
          {selects.map(([name, label, options]) => (
            <FilterSelect
              key={name}
              label={label}
              value={filters[name]}
              options={options}
              onChange={(value) => setFilter(name, value)}
            />
          ))}
        </div>
      </div>
      <div className="mt-6">
        {notice}
        {!data ? (
          <LoadState error={page.error} onRetry={page.reload} />
        ) : (
          <div aria-busy={page.loading} className={page.loading ? 'opacity-60' : ''}>
            <ResultsBar total={data.total} filters={filters} onClear={page.clearFilters} />
            <ul className="mt-3 divide-y divide-slate-200 rounded-lg border border-slate-200 bg-surface">
              {data.items.map((item) => (
                <li
                  key={item.id}
                  className="flex flex-wrap items-start justify-between gap-3 px-4 py-3 text-sm"
                >
                  {renderItem(item)}
                </li>
              ))}
              {data.items.length === 0 && (
                <li className="p-6 text-slate-600">
                  {Object.keys(filters).length ? noMatchesText : emptyText}
                </li>
              )}
            </ul>
            <Pagination
              page={data.page}
              pageCount={data.pageCount}
              onChange={(value) => setFilter('page', String(value))}
            />
          </div>
        )}
      </div>
    </>
  )
}
