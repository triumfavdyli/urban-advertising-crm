import { useCallback, useEffect, useMemo, useState } from 'react'
import api from '../services/api'
import * as authService from '../services/authService'
import { AuthContext } from './AuthContext'

export default function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [timedOut, setTimedOut] = useState(false)

  // The browser cannot read the login cookie, so ask the backend who is logged in.
  // Without an answer in time that stays unknown: "loading" remains and the user can retry.
  const checkSession = useCallback(() => {
    setTimedOut(false)
    authService
      .getCurrentUser()
      .catch((error) => {
        if (error.code === 'ECONNABORTED') throw error
        return null
      })
      .then(
        (found) => {
          setUser(found)
          setLoading(false)
        },
        () => setTimedOut(true),
      )
  }, [])
  useEffect(checkSession, [checkSession])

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
      timedOut,
      checkSession,
      setUser,
      login: async (email, password) => setUser(await authService.login(email, password)),
      logout: async () => {
        await authService.logout()
        setUser(null)
      },
    }),
    [user, loading, timedOut, checkSession],
  )

  return <AuthContext value={value}>{children}</AuthContext>
}
