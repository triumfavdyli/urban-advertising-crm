import { ArrowLeft, Pencil, Trash2 } from 'lucide-react'
import { useCallback, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useRequest } from '../hooks/useRequest'
import { useToast } from '../hooks/useToast'
import t from '../i18n'
import { secondaryButton } from './buttonStyles'
import ConfirmDialog from './ConfirmDialog'
import LoadState from './LoadState'

export default function RecordDetailsPage({
  api,
  backTo,
  backLabel,
  titleOf,
  badgeOf,
  form,
  texts,
  children,
}) {
  const Form = form
  const { id } = useParams()
  const { data, error, reload } = useRequest(useCallback(() => api.get(id), [api, id]))
  const [dialog, setDialog] = useState('')
  const notify = useToast()
  const navigate = useNavigate()

  return (
    <>
      <Link
        to={backTo}
        className="inline-flex items-center gap-1 text-sm text-blue-800 hover:underline"
      >
        <ArrowLeft size={16} aria-hidden="true" />
        {backLabel}
      </Link>
      <div className="mt-3">
        {!data ? (
          <LoadState error={error} onRetry={reload} />
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex min-w-0 flex-wrap items-center gap-3">
                <h1 className="min-w-0 text-2xl font-semibold break-words">{titleOf(data)}</h1>
                {badgeOf(data)}
              </div>
              {form && (
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => setDialog('edit')}
                    className={secondaryButton}
                  >
                    <Pencil size={16} aria-hidden="true" />
                    {t.edit}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDialog('delete')}
                    className={secondaryButton}
                  >
                    <Trash2 size={16} aria-hidden="true" />
                    {t.delete}
                  </button>
                </div>
              )}
            </div>
            <div className="mt-6 grid items-start gap-6 lg:grid-cols-2">
              {children(data, reload)}
            </div>
          </>
        )}
      </div>

      {dialog === 'edit' && (
        <Form
          record={data}
          onClose={() => setDialog('')}
          onSaved={() => {
            setDialog('')
            notify(t.changesSaved)
            reload()
          }}
        />
      )}
      {dialog === 'delete' && (
        <ConfirmDialog
          title={texts.deleteTitle}
          message={`${titleOf(data)}: ${texts.deleteText}`}
          confirmLabel={t.delete}
          onClose={() => setDialog('')}
          onConfirm={async () => {
            await api.remove(id)
            notify(texts.deleted)
            navigate(backTo, { replace: true })
          }}
        />
      )}
    </>
  )
}
