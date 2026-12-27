import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { useToast } from '../hooks/useToast'
import t from '../i18n'
import { clientDocumentApi, FILE_TYPES, fileProblem } from '../services/documentService'
import { clientApplicationApi, getOwnBusiness } from '../services/portalService'
import { requestLimits } from '../services/grantLimits'
import Field from './Field'
import RecordFormModal from './RecordFormModal'

const MAX_FILES = 5

export default function GrantApplyForm({ grant, onClose }) {
  const { user } = useAuth()
  const notify = useToast()
  const navigate = useNavigate()
  const [files, setFiles] = useState([])
  const limits = requestLimits(grant)

  const problem = files.length > MAX_FILES ? t.tooManyFiles : files.map(fileProblem).find(Boolean)

  async function save(values) {
    if (problem) return
    const answers = {
      grantId: grant.id,
      contactName: values.contactName,
      contactEmail: values.contactEmail,
      contactPhone: values.contactPhone,
      reason: values.reason,
      projectDescription: values.projectDescription,
      requestedAmount: Number(values.requestedAmount),
    }
    const { data } = await clientApplicationApi.save(null, answers)

    const failedFiles = []
    for (const file of files) {
      try {
        await clientDocumentApi.upload(file, { applicationId: data.id })
      } catch {
        failedFiles.push(file.name)
      }
    }
    notify(t.applicationSent)
    navigate(`/client/applications/${data.id}`, { state: { failedFiles } })
  }

  return (
    <RecordFormModal
      title={t.applyForGrant}
      labels={t.applicationFields}
      defaults={{ contactName: user.fullName, contactEmail: user.email }}
      loadOptions={getOwnBusiness}
      submitLabel={t.sendApplication}
      onSave={save}
      onClose={onClose}
    >
      {({ options: business, field }) => (
        <>
          <p className="text-sm text-slate-600">{grant.title}</p>
          <Field label={t.businessFields.name} value={business.name} readOnly hint={t.filledAutomatically} />
          <Field {...field('contactName')} required minLength={2} maxLength={150} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field {...field('contactEmail')} type="email" required maxLength={150} />
            <Field
              {...field('contactPhone')}
              defaultValue={business.phone ?? ''}
              type="tel"
              required
              maxLength={50}
            />
          </div>
          <Field {...field('reason')} as="textarea" rows={3} required maxLength={5000} />
          <Field {...field('projectDescription')} as="textarea" rows={4} required maxLength={5000} />
          <Field
            {...field('requestedAmount')}
            type="number"
            min={limits.min ?? '0.01'}
            max={limits.max ?? '9999999999'}
            step="0.01"
            required
            hint={limits.text && `${t.grantFields.requestLimits}: ${limits.text}.`}
          />
          <Field
            label={t.supportingDocuments}
            type="file"
            accept={FILE_TYPES}
            multiple
            hint={t.supportingDocumentsHint}
            error={problem}
            onChange={(event) => setFiles([...event.target.files])}
          />
        </>
      )}
    </RecordFormModal>
  )
}
