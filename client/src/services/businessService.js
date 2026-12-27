import api from './api'

const path = '/crm/businesses'

export const listBusinesses = (params) => api.get(path, { params }).then(({ data }) => data)
export const getBusinessOptions = () => api.get(`${path}/options`).then(({ data }) => data)
export const getBusiness = (id) => api.get(`${path}/${id}`).then(({ data }) => data.business)
export const deleteBusiness = (id) => api.delete(`${path}/${id}`)

export const saveBusiness = (id, values) =>
  (id ? api.put(`${path}/${id}`, values) : api.post(path, values)).then(({ data }) => data.business)

const sendRows = (url) => (data) =>
  api.post(url, data, { timeout: 60000 }).then((response) => response.data.rows)
export const previewImport = sendRows(`${path}/import/preview`)
export const importBusinesses = sendRows(`${path}/import`)

export const saveContact = (businessId, id, values) =>
  id
    ? api.put(`${path}/${businessId}/contacts/${id}`, values)
    : api.post(`${path}/${businessId}/contacts`, values)
export const deleteContact = (businessId, id) => api.delete(`${path}/${businessId}/contacts/${id}`)
