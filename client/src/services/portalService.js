import api from './api'
import { recordApi } from './recordService'

export const clientProjectApi = recordApi('projects', '/client')
export const clientGrantApi = recordApi('grants', '/client')
export const clientApplicationApi = recordApi('applications', '/client')

export const getClientDashboard = () => api.get('/client/dashboard').then(({ data }) => data)

export const getOwnBusiness = () => api.get('/client/business').then(({ data }) => data.business)
export const updateOwnBusiness = (values) => api.put('/client/business', values)

function notificationApi(area) {
  const path = `${area}/notifications`
  return {
    page: path,
    list: (params) => api.get(path, { params }).then(({ data }) => data),
    getUnreadCount: () => api.get(`${path}/unread`).then(({ data }) => data.unread),
    markRead: (id) => api.patch(`${path}/${id}/read`),
    markAllRead: () => api.post(`${path}/read`),
  }
}
const staffNotifications = notificationApi('/crm')
export const NOTIFICATIONS_BY_ROLE = {
  admin: staffNotifications,
  employee: staffNotifications,
  client: notificationApi('/client'),
}

export const getOwnProfile = () => api.get('/client/profile').then(({ data }) => data.user)
export const updateOwnProfile = (values) =>
  api.put('/client/profile', values).then(({ data }) => data.user)
export const changePassword = (values) => api.put('/client/password', values)

export const ownReferralApi = recordApi('referrals', '/partner')
export const ownCommissionApi = recordApi('commissions', '/partner')

export const getPartnerDashboard = () => api.get('/partner/dashboard').then(({ data }) => data)
export const getPartnerProfile = () => api.get('/partner/profile').then(({ data }) => data)
export const updatePartnerProfile = (values) =>
  api.put('/partner/profile', values).then(({ data }) => data)
export const changePartnerPassword = (values) => api.put('/partner/password', values)
