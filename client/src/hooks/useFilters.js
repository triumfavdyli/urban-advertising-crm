import { useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'

export function useFilters() {
  const [params, setParams] = useSearchParams()
  const filters = useMemo(() => Object.fromEntries(params), [params])

  function setFilter(name, value) {
    const next = { ...filters, [name]: value }
    if (name !== 'page') delete next.page
    if (name !== 'page') delete next.id
    if (!value) delete next[name]
    setParams(next)
  }

  return { filters, setFilter, clearFilters: () => setParams({}) }
}
