import { useEffect, useMemo, useState } from 'react'
import api from '../services/api'
import * as authService from '../services/authService'
import { AuthContext } from './AuthContext'

export default function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  // The browser cannot read the login cookie, so ask the backend who is logged in.
  useEffect(() => {
    authService
      .getCurrentUser()
      .then(setUser, () => setUser(null))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    const id = api.interceptors.response.use(undefined, (error) => {
      if (error.response?.status === 401) setUser(null)
      return Promise.reject(error)
    })
    return () => api.interceptors.response.eject(id)
  }, [])

  const value = useMemo(
    () => ({
      user,
      loading,
      setUser,
      login: async (email, password) => setUser(await authService.login(email, password)),
      logout: async () => {
        await authService.logout()
        setUser(null)
      },
    }),
    [user, loading],
  )

  return <AuthContext value={value}>{children}</AuthContext>
}
