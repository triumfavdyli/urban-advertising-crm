import { useCallback, useEffect, useState } from 'react'

// Loads data and reloads when "load" changes (wrap it in useCallback).
// While reloading, the previous data stays visible.
export function useRequest(load) {
  const [state, setState] = useState({ data: null, error: null, loading: true })
  const [version, setVersion] = useState(0)

  useEffect(() => {
    let current = true
    setState((previous) => ({ ...previous, error: null, loading: true }))
    load().then(
      (data) => current && setState({ data, error: null, loading: false }),
      (error) => current && setState({ data: null, error, loading: false }),
    )
    return () => {
      current = false
    }
  }, [load, version])

  const reload = useCallback(() => setVersion((value) => value + 1), [])
  return { ...state, reload }
}
