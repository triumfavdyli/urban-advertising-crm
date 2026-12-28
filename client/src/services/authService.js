import api from './api'

export const login = (email, password) =>
  api.post('/auth/login', { email, password }).then(({ data }) => data.user)

export const logout = () => api.post('/auth/logout')

// The first request after a quiet period: the server may still be starting.
const SESSION_CHECK_TIMEOUT_MS = 25000

export const getCurrentUser = () =>
  api.get('/auth/me', { timeout: SESSION_CHECK_TIMEOUT_MS }).then(({ data }) => data.user)
