import api from './api'

export const login = (email, password) =>
  api.post('/auth/login', { email, password }).then(({ data }) => data.user)

export const logout = () => api.post('/auth/logout')

export const getCurrentUser = () => api.get('/auth/me').then(({ data }) => data.user)
