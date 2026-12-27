import api from './api'

// The backend answers each request within about 20 seconds. If the AI needs longer, it sends
// status 202 with an id, and the answer is collected with further requests.
const options = { timeout: 30000 }

async function ask(path, data) {
  let response = await api.post(path, data, options)
  while (response.status === 202) {
    response = await api.get(`/crm/ai/answers/${response.data.id}`, options)
  }
  return response.data
}

export const getAiStatus = () => api.get('/crm/ai/status').then(({ data }) => data)
export const summarizeGrant = (grantId) => ask(`/crm/grants/${grantId}/ai-summary`, null)
export const matchBusiness = (grantId, businessId) =>
  ask(`/crm/grants/${grantId}/ai-match`, { businessId })
