import { Download, Plus } from 'lucide-react'
import { useCallback, useState } from 'react'
import { useRequest } from '../hooks/useRequest'
import { useToast } from '../hooks/useToast'
import { formatDate } from '../i18n/format'
import t from '../i18n'
import { errorText } from '../services/errors'
import { iconButton, secondaryButton } from './buttonStyles'
import DocumentForm from './DocumentForm'
import FormError from './FormError'
import LoadState from './LoadState'
import Panel from './Panel'

export default function ApplicationDocuments({ applicationId, api, canUpload, onUploaded }) {
  const { data, error, reload } = useRequest(
    useCallback(() => api.list({ applicationId }), [api, applicationId]),
  )
  const [uploading, setUploading] = useState(false)
  const [downloadError, setDownloadError] = useState('')
  const notify = useToast()

  async function download(document) {
    setDownloadError('')
    try {
      await api.download(document)
    } catch (err) {
      setDownloadError(errorText(err))
    }
  }

  return (
    <Panel
      title={t.nav.documents}
      action={
        canUpload && (
          <button type="button" onClick={() => setUploading(true)} className={secondaryButton}>
            <Plus size={16} aria-hidden="true" />
            {t.newDocument}
          </button>
        )
      }
    >
      <FormError>{downloadError}</FormError>
      {!data ? (
        <LoadState error={error} onRetry={reload} />
      ) : (
        <ul className="divide-y divide-slate-200 text-sm">
          {data.items.map((document) => (
            <li
              key={document.id}
              className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
            >
              <div className="min-w-0 break-words">
                <p className="font-medium">{document.fileName}</p>
                <p className="text-slate-600">
                  {t.fileKinds[document.mimeType]} · {formatDate(document.createdAt)}
                  {document.visibility && ` · ${t.visibilities[document.visibility]}`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => download(document)}
                aria-label={`${t.download}: ${document.fileName}`}
                title={t.download}
                className={iconButton}
              >
                <Download size={16} aria-hidden="true" />
              </button>
            </li>
          ))}
          {data.items.length === 0 && <li className="text-slate-600">{t.noDocuments}</li>}
        </ul>
      )}
      {uploading && (
        <DocumentForm
          api={api}
          related={`applicationId:${applicationId}`}
          onClose={() => setUploading(false)}
          onSaved={() => {
            setUploading(false)
            notify(t.documentUploaded)
            reload()
            onUploaded()
          }}
        />
      )}
    </Panel>
  )
}
