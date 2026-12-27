import api from './api'

const options = { timeout: 70000 }

export const getAiStatus = () => api.get('/crm/ai/status').then(({ data }) => data)
export const summarizeGrant = (grantId) =>
  api.post(`/crm/grants/${grantId}/ai-summary`, null, options).then(({ data }) => data)
export const matchBusiness = (grantId, businessId) =>
  api.post(`/crm/grants/${grantId}/ai-match`, { businessId }, options).then(({ data }) => data)
