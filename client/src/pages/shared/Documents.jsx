import { Download, Eye, EyeOff, Trash2 } from 'lucide-react'
import { useState } from 'react'
import Badge from '../../components/Badge'
import BusinessLink from '../../components/BusinessLink'
import { iconButton, secondaryButton } from '../../components/buttonStyles'
import ConfirmDialog from '../../components/ConfirmDialog'
import DocumentForm from '../../components/DocumentForm'
import FormError from '../../components/FormError'
import RecordListPage from '../../components/RecordListPage'
import { useAuth } from '../../hooks/useAuth'
import { useRecordPage } from '../../hooks/useRecordPage'
import { formatDate } from '../../i18n/format'
import t from '../../i18n'
import { clientDocumentApi, staffDocumentApi } from '../../services/documentService'
import { errorText } from '../../services/errors'

export default function Documents() {
  const { user } = useAuth()
  const staff = user.role !== 'client'
  const api = staff ? staffDocumentApi : clientDocumentApi
  const page = useRecordPage(api.list)
  const [error, setError] = useState('')

  async function run(action) {
    setError('')
    try {
      await action()
    } catch (err) {
      setError(errorText(err))
    }
  }

  const share = (document) =>
    run(async () => {
      const shared = document.visibility === 'Client'
      await api.setVisibility(document.id, shared ? 'Internal' : 'Client')
      page.finish(shared ? t.documentHidden : t.documentShared)
    })

  return (
    <>
      <RecordListPage
        page={page}
        title={t.nav.documents}
        actionLabel={t.newDocument}
        searchLabel={staff ? t.searchDocuments : t.searchOwnDocuments}
        selects={
          staff ? [['visibility', t.documentFields.visibility, Object.entries(t.visibilities)]] : []
        }
        emptyText={t.noDocuments}
        noMatchesText={t.noMatches}
        notice={<FormError>{error}</FormError>}
        renderItem={(document) => (
          <>
            <div className="min-w-0 flex-1 basis-60 break-words">
              <p className="flex flex-wrap items-center gap-2 font-medium">
                {document.fileName}
                <Badge>{t.fileKinds[document.mimeType]}</Badge>
                {staff && (
                  <Badge color={document.visibility === 'Client' ? 'green' : 'neutral'}>
                    {t.visibilities[document.visibility]}
                  </Badge>
                )}
              </p>
              {staff && (
                <p>
                  <BusinessLink business={document.business} />
                </p>
              )}
              {document.project && (
                <p className="text-slate-600">
                  {t.project}: {document.project.name}
                </p>
              )}
              {document.application && (
                <p className="text-slate-600">
                  {t.application}: {document.application.grant.title}
                </p>
              )}
              <p className="text-slate-600">
                {t.uploaded}: {formatDate(document.createdAt)} ·{' '}
                {staff
                  ? document.uploadedBy
                  : document.fromClient
                    ? t.uploadedByBusiness
                    : t.uploadedByAgency}
              </p>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => run(() => api.download(document))}
                aria-label={`${t.download}: ${document.fileName}`}
                className={secondaryButton}
              >
                <Download size={16} aria-hidden="true" />
                {t.download}
              </button>
              {staff && !document.fromClient && (
                <ShareButton document={document} onClick={() => share(document)} />
              )}
              {staff && (
                <button
                  type="button"
                  onClick={() => page.setDeleting(document)}
                  aria-label={`${t.delete}: ${document.fileName}`}
                  className={iconButton}
                >
                  <Trash2 size={16} aria-hidden="true" />
                </button>
              )}
            </div>
          </>
        )}
      />
      {page.editing && (
        <DocumentForm
          api={api}
          staff={staff}
          onClose={() => page.setEditing(null)}
          onSaved={() => page.finish(t.documentUploaded)}
        />
      )}
      {page.deleting && (
        <ConfirmDialog
          title={t.deleteDocument}
          message={`${page.deleting.fileName}: ${t.deleteDocumentText}`}
          confirmLabel={t.delete}
          onClose={() => page.setDeleting(null)}
          onConfirm={async () => {
            await api.remove(page.deleting.id)
            page.finish(t.documentDeleted)
          }}
        />
      )}
    </>
  )
}

function ShareButton({ document, onClick }) {
  const shared = document.visibility === 'Client'
  const Icon = shared ? EyeOff : Eye
  const label = shared ? t.hideFromClient : t.shareWithClient
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={`${label}: ${document.fileName}`}
      className={iconButton}
    >
      <Icon size={16} aria-hidden="true" />
    </button>
  )
}
