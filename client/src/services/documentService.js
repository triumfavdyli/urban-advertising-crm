import t from '../i18n'
import api from './api'

export const FILE_TYPES = '.pdf,.docx,.xlsx,.jpg,.jpeg,.png'
export const MAX_FILE_SIZE = 10 * 1024 * 1024
export function fileProblem(file) {
  if (file.size === 0) return t.errors.FILE_REQUIRED
  if (file.size > MAX_FILE_SIZE) return t.errors.FILE_TOO_LARGE
  const allowed = FILE_TYPES.split(',').some((type) => file.name.toLowerCase().endsWith(type))
  return allowed ? '' : t.errors.FILE_TYPE_NOT_ALLOWED
}

const TRANSFER_TIMEOUT = 120000

function documentApi(area) {
  const path = `${area}/documents`
  return {
    list: (params) => api.get(path, { params }).then(({ data }) => data),
    getOptions: () => api.get(`${path}/options`).then(({ data }) => data),
    upload: (file, details) =>
      api.post(path, file, {
        params: { ...details, fileName: file.name },
        headers: { 'Content-Type': 'application/octet-stream' },
        timeout: TRANSFER_TIMEOUT,
      }),
    setVisibility: (id, visibility) => api.patch(`${path}/${id}`, { visibility }),
    remove: (id) => api.delete(`${path}/${id}`),
    download: ({ id, fileName }) => download(`${path}/${id}/file`, fileName),
  }
}

async function download(url, fileName) {
  let response
  try {
    response = await api.get(url, { responseType: 'blob', timeout: TRANSFER_TIMEOUT })
  } catch (error) {
    if (error.response) error.response.data = JSON.parse(await error.response.data.text())
    throw error
  }
  const link = document.createElement('a')
  link.href = URL.createObjectURL(response.data)
  link.download = fileName
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 10000)
}

export const staffDocumentApi = documentApi('/crm')
export const clientDocumentApi = documentApi('/client')
