import api from './api'

export const listAccounts = (params) =>
  api.get('/accounts', { params }).then(({ data }) => data)
export const createAccount = (role, values) => api.post(`/accounts/${role}s`, values)
export const updateAccount = (id, values) => api.put(`/accounts/${id}`, values)
export const deleteAccount = (id) => api.delete(`/accounts/${id}`)
export const setAccountActive = (id, isActive) =>
  api.patch(`/accounts/${id}/status`, { isActive })
