import api from './api'

export const getDashboard = () => api.get('/crm/dashboard').then(({ data }) => data)
export const getReports = (params) => api.get('/crm/reports', { params }).then(({ data }) => data)
