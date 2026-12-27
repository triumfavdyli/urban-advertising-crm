import api from './api'

export function recordApi(name, area = '/crm') {
  const path = `${area}/${name}`
  return {
    list: (params) => api.get(path, { params }).then(({ data }) => data),
    get: (id) => api.get(`${path}/${id}`).then(({ data }) => data),
    save: (id, values) => (id ? api.put(`${path}/${id}`, values) : api.post(path, values)),
    setStatus: (id, status) => api.patch(`${path}/${id}/status`, { status }),
    remove: (id) => api.delete(`${path}/${id}`),
  }
}

export const leadApi = recordApi('leads')
export const activityApi = recordApi('activities')
export const taskApi = recordApi('tasks')
export const grantApi = recordApi('grants')
export const applicationApi = recordApi('applications')
export const projectApi = recordApi('projects')
export const requestApi = recordApi('service-requests')
export const referralApi = recordApi('referrals')
export const partnerApi = recordApi('partners')
export const commissionApi = recordApi('commissions')
export const clientRequestApi = recordApi('service-requests', '/client')

export const getFormOptions = () => api.get('/crm/form-options').then(({ data }) => data)
export const getGrantOptions = () => api.get('/crm/grants/options').then(({ data }) => data)
export const getApplicationOptions = () =>
  api.get('/crm/applications/options').then(({ data }) => data)
export const getCommissionOptions = () =>
  api.get('/crm/commissions/options').then(({ data }) => data)
