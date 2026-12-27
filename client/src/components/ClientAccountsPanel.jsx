import { Plus } from 'lucide-react'
import { useState } from 'react'
import { useToast } from '../hooks/useToast'
import t from '../i18n'
import AccountForm from './AccountForm'
import Badge from './Badge'
import { secondaryButton } from './buttonStyles'
import Panel from './Panel'

export default function ClientAccountsPanel({ business, onChanged }) {
  const [open, setOpen] = useState(false)
  const notify = useToast()
  const isActiveClient = business.status === 'Active Client'

  return (
    <Panel
      title={t.clientAccounts}
      action={
        isActiveClient && (
          <button type="button" onClick={() => setOpen(true)} className={secondaryButton}>
            <Plus size={16} aria-hidden="true" />
            {t.createAccount}
          </button>
        )
      }
    >
      {business.clientProfiles.length === 0 ? (
        <p className="text-sm text-slate-600">
          {isActiveClient ? t.noClientAccounts : t.clientAccountRule}
        </p>
      ) : (
        <ul className="divide-y divide-slate-200">
          {business.clientProfiles.map(({ id, user }) => (
            <li
              key={id}
              className="flex justify-between gap-3 py-3 text-sm first:pt-0 last:pb-0"
            >
              <div className="min-w-0 break-words">
                <p className="font-medium">{user.fullName}</p>
                <p className="text-slate-600">{user.email}</p>
              </div>
              <div className="shrink-0">
                <Badge color={user.isActive ? 'green' : 'red'}>
                  {user.isActive ? t.active : t.inactive}
                </Badge>
              </div>
            </li>
          ))}
        </ul>
      )}
      {open && (
        <AccountForm
          role="client"
          businessId={business.id}
          onClose={() => setOpen(false)}
          onSaved={() => {
            setOpen(false)
            notify(t.accountCreated)
            onChanged()
          }}
        />
      )}
    </Panel>
  )
}
