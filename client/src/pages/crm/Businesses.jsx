import { Plus, Upload } from 'lucide-react'
import { useCallback } from 'react'
import { Link } from 'react-router-dom'
import BusinessStatusBadge from '../../components/BusinessStatusBadge'
import { primaryButton, secondaryButton } from '../../components/buttonStyles'
import FilterSelect from '../../components/FilterSelect'
import LoadState from '../../components/LoadState'
import Pagination from '../../components/Pagination'
import SearchForm from '../../components/SearchForm'
import { useFilters } from '../../hooks/useFilters'
import { useRequest } from '../../hooks/useRequest'
import t from '../../i18n'
import { getBusinessOptions, listBusinesses } from '../../services/businessService'

const same = (values = []) => values.map((value) => [value, value])

export default function Businesses() {
  const { filters, setFilter, clearFilters } = useFilters()
  const { data, error, loading, reload } = useRequest(
    useCallback(() => listBusinesses(filters), [filters]),
  )
  const { data: options } = useRequest(getBusinessOptions)
  const filtered = Object.keys(filters).some((name) => name !== 'page')

  const selects = [
    ['status', t.status, Object.entries(t.businessStatuses)],
    ['sector', t.sector, same(options?.sectors)],
    ['municipality', t.municipality, same(options?.municipalities)],
    ['source', t.source, Object.entries(t.businessSources)],
  ]

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">{t.nav.businesses}</h1>
        <div className="flex flex-wrap gap-3">
          <Link to="/crm/businesses/import" className={secondaryButton}>
            <Upload size={16} aria-hidden="true" />
            {t.importBusinesses}
          </Link>
          <Link to="/crm/businesses/new" className={primaryButton}>
            <Plus size={16} aria-hidden="true" />
            {t.newBusiness}
          </Link>
        </div>
      </div>

      <div className="mt-6 space-y-3">
        <SearchForm
          label={t.searchBusinesses}
          value={filters.search}
          onSearch={(value) => setFilter('search', value)}
        />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {selects.map(([name, label, values]) => (
            <FilterSelect
              key={name}
              label={label}
              value={filters[name]}
              options={values}
              onChange={(value) => setFilter(name, value)}
            />
          ))}
        </div>
      </div>

      <div className="mt-6">
        {!data ? (
          <LoadState error={error} onRetry={reload} />
        ) : (
          <div aria-busy={loading} className={loading ? 'opacity-60' : ''}>
            <div className="flex min-h-9 items-center justify-between text-sm text-slate-600">
              <span>
                {t.results}: {data.total}
              </span>
              {filtered && (
                <button type="button" onClick={clearFilters} className={secondaryButton}>
                  {t.clearFilters}
                </button>
              )}
            </div>
            {data.items.length === 0 ? (
              <p className="mt-3 rounded-lg border border-slate-200 bg-surface p-6 text-slate-600">
                {filtered ? t.noMatches : t.noBusinesses}
              </p>
            ) : (
              <div className="mt-3 overflow-hidden rounded-lg border border-slate-200 bg-surface">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <tr>
                      <th className="px-4 py-3 font-medium">{t.name}</th>
                      <th className="hidden px-4 py-3 font-medium md:table-cell">{t.sector}</th>
                      <th className="hidden px-4 py-3 font-medium md:table-cell">
                        {t.municipality}
                      </th>
                      <th className="hidden px-4 py-3 font-medium xl:table-cell">{t.source}</th>
                      <th className="hidden px-4 py-3 font-medium lg:table-cell">
                        {t.assignedEmployee}
                      </th>
                      <th className="px-4 py-3 font-medium">{t.status}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {data.items.map((business) => (
                      <tr key={business.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3">
                          <Link
                            to={`/crm/businesses/${business.id}`}
                            className="font-medium break-words text-blue-800 hover:underline"
                          >
                            {business.name}
                          </Link>
                          <p className="text-slate-500">{business.registrationNumber}</p>
                          <p className="text-slate-500 md:hidden">
                            {business.sector} · {business.municipality}
                          </p>
                        </td>
                        <td className="hidden px-4 py-3 md:table-cell">{business.sector}</td>
                        <td className="hidden px-4 py-3 md:table-cell">{business.municipality}</td>
                        <td className="hidden px-4 py-3 xl:table-cell">
                          {t.businessSources[business.source]}
                        </td>
                        <td className="hidden px-4 py-3 lg:table-cell">
                          {business.assignedEmployee?.fullName ?? t.notAssigned}
                        </td>
                        <td className="px-4 py-3">
                          <BusinessStatusBadge status={business.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <Pagination
              page={data.page}
              pageCount={data.pageCount}
              onChange={(page) => setFilter('page', String(page))}
            />
          </div>
        )}
      </div>
    </>
  )
}
