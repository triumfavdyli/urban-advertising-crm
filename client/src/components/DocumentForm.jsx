import { useState } from 'react'
import t from '../i18n'
import { FILE_TYPES, fileProblem } from '../services/documentService'
import Field from './Field'
import Options from './Options'
import RecordFormModal from './RecordFormModal'

export default function DocumentForm({ api, staff, related = '', onClose, onSaved }) {
  const [businessId, setBusinessId] = useState('')
  const [fileError, setFileError] = useState('')

  async function save({ file, related: choice, visibility }) {
    if (fileError) return
    const [kind, id] = choice.split(':')
    await api.upload(file, {
      ...(staff && { businessId, visibility }),
      ...(id && { [kind]: id }),
    })
    onSaved()
  }

  function checkFile(event) {
    const file = event.target.files[0]
    setFileError(file ? fileProblem(file) : '')
  }

  return (
    <RecordFormModal
      title={t.newDocument}
      labels={t.documentFields}
      defaults={{ visibility: 'Internal', related }}
      loadOptions={api.getOptions}
      onSave={save}
      onClose={onClose}
    >
      {({ options, field }) => {
        const business = staff
          ? options.businesses.find(({ id }) => String(id) === businessId)
          : options.businesses[0]
        return (
          <>
            <Field
              name="file"
              label={t.documentFields.file}
              type="file"
              accept={FILE_TYPES}
              required
              hint={t.fileHint}
              error={fileError}
              onChange={checkFile}
            />
            {staff && (
              <Field
                {...field('businessId')}
                defaultValue={undefined}
                as="select"
                required
                value={businessId}
                onChange={(event) => setBusinessId(event.target.value)}
              >
                <option value="">{t.choose}</option>
                {options.businesses.map(({ id, name }) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </Field>
            )}
            <Field key={businessId} {...field('related')} as="select" disabled={!business}>
              <option value="">{t.notRelated}</option>
              {business?.projects.map(({ id, name }) => (
                <option key={`p${id}`} value={`projectId:${id}`}>
                  {t.project}: {name}
                </option>
              ))}
              {business?.grantApplications.map(({ id, grant }) => (
                <option key={`a${id}`} value={`applicationId:${id}`}>
                  {t.application}: {grant.title}
                </option>
              ))}
            </Field>
            {staff && (
              <Field {...field('visibility')} as="select" hint={t.visibilityHint}>
                <Options labels={t.visibilities} />
              </Field>
            )}
          </>
        )
      }}
    </RecordFormModal>
  )
}
