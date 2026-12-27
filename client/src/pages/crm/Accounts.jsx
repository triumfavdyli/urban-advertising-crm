import { Pencil, Plus, Trash2 } from 'lucide-react'
import { useCallback, useState } from 'react'
import { Link } from 'react-router-dom'
import AccountForm from '../../components/AccountForm'
import Badge from '../../components/Badge'
import { iconButton, primaryButton, secondaryButton } from '../../components/buttonStyles'
import ConfirmDialog from '../../components/ConfirmDialog'
import FilterSelect from '../../components/FilterSelect'
import LoadState from '../../components/LoadState'
import Pagination from '../../components/Pagination'
import SearchForm from '../../components/SearchForm'
import { useAuth } from '../../hooks/useAuth'
import { useFilters } from '../../hooks/useFilters'
import { useRequest } from '../../hooks/useRequest'
import { useToast } from '../../hooks/useToast'
import t from '../../i18n'
import { deleteAccount, listAccounts, setAccountActive } from '../../services/accountService'

export default function Accounts() {
  const { user: me } = useAuth()
  const notify = useToast()
  const { filters, setFilter } = useFilters()
  const { data, error, loading, reload } = useRequest(
    useCallback(() => listAccounts(filters), [filters]),
  )
  const [form, setForm] = useState(null)
  const [toggling, setToggling] = useState(null)
  const [deleting, setDeleting] = useState(null)

  function finish(message) {
    setForm(null)
    setToggling(null)
    setDeleting(null)
    notify(message)
    reload()
  }

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">{t.nav.accounts}</h1>
        <div className="flex flex-wrap gap-3">
          {['employee', 'partner'].map((role) => (
            <button
              key={role}
              type="button"
              onClick={() => setForm({ role })}
              className={primaryButton}
            >
              <Plus size={16} aria-hidden="true" />
              {t.roles[role]}
            </button>
          ))}
        </div>
      </div>
      <p className="mt-2 text-sm text-slate-600">{t.clientAccountsInfo}</p>

      <div className="mt-6 grid gap-3 sm:grid-cols-[1fr_14rem]">
        <SearchForm
          label={t.searchAccounts}
          value={filters.search}
          onSearch={(value) => setFilter('search', value)}
        />
        <FilterSelect
          label={t.accountFields.role}
          value={filters.role}
          options={Object.entries(t.roles)}
          onChange={(value) => setFilter('role', value)}
        />
      </div>

      <div className="mt-6">
        {!data ? (
          <LoadState error={error} onRetry={reload} />
        ) : (
          <div aria-busy={loading} className={loading ? 'opacity-60' : ''}>
            <p className="text-sm text-slate-600">
              {t.results}: {data.total}
            </p>
            <ul className="mt-3 divide-y divide-slate-200 rounded-lg border border-slate-200 bg-surface">
              {data.items.map((account) => (
                <li
                  key={account.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm"
                >
                  <div className="min-w-0 break-words">
                    <p className="flex flex-wrap items-center gap-2 font-medium">
                      {account.fullName}
                      <Badge color="blue">{t.roles[account.role]}</Badge>
                      {!account.isActive && <Badge color="red">{t.inactive}</Badge>}
                    </p>
                    <p className="text-slate-600">{account.email}</p>
                    {account.partner && (
                      <p className="text-slate-600">
                        {t.referralCode}: {account.partner.referralCode}
                      </p>
                    )}
                    {account.clientProfile && (
                      <Link
                        to={`/crm/businesses/${account.clientProfile.business.id}`}
                        className="text-blue-800 hover:underline"
                      >
                        {account.clientProfile.business.name}
                      </Link>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setForm({ role: account.role, account })}
                      aria-label={`${t.edit}: ${account.fullName}`}
                      className={iconButton}
                    >
                      <Pencil size={16} aria-hidden="true" />
                    </button>
                    {account.id !== me.id && (
                      <>
                        <button
                          type="button"
                          onClick={() => setToggling(account)}
                          className={secondaryButton}
                        >
                          {account.isActive ? t.deactivate : t.activate}
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleting(account)}
                          className={secondaryButton}
                        >
                          <Trash2 size={16} aria-hidden="true" />
                          {t.deleteAccount}
                        </button>
                      </>
                    )}
                  </div>
                </li>
              ))}
              {data.items.length === 0 && <li className="p-6 text-slate-600">{t.noMatches}</li>}
            </ul>
            <Pagination
              page={data.page}
              pageCount={data.pageCount}
              onChange={(page) => setFilter('page', String(page))}
            />
          </div>
        )}
      </div>

      {form && (
        <AccountForm
          {...form}
          ownAccount={form.account?.id === me.id}
          onClose={() => setForm(null)}
          onSaved={() => finish(form.account ? t.changesSaved : t.accountCreated)}
        />
      )}
      {deleting && (
        <ConfirmDialog
          title={t.deleteAccount}
          message={
            <>
              <span className="mb-3 block break-words">
                <strong className="block">{deleting.fullName}</strong>
                <span className="block">{deleting.email}</span>
                <span className="block">
                  {t.accountFields.role}: {t.roles[deleting.role]}
                </span>
              </span>
              {t.deleteAccountText}
            </>
          }
          confirmLabel={t.delete}
          onClose={() => setDeleting(null)}
          onConfirm={async () => {
            await deleteAccount(deleting.id)
            if (data.items.length === 1 && data.page > 1) setFilter('page', String(data.page - 1))
            finish(t.accountDeleted)
          }}
        />
      )}
      {toggling && (
        <ConfirmDialog
          title={toggling.isActive ? t.deactivate : t.activate}
          message={`${toggling.fullName}: ${toggling.isActive ? t.deactivateText : t.activateText}`}
          confirmLabel={toggling.isActive ? t.deactivate : t.activate}
          onClose={() => setToggling(null)}
          onConfirm={async () => {
            await setAccountActive(toggling.id, !toggling.isActive)
            finish(toggling.isActive ? t.accountDeactivated : t.accountActivated)
          }}
        />
      )}
    </>
  )
}
