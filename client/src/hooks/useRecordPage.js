import { useCallback, useState } from 'react'
import { useFilters } from './useFilters'
import { useRequest } from './useRequest'
import { useToast } from './useToast'

export function useRecordPage(load) {
  const notify = useToast()
  const { filters, setFilter, clearFilters } = useFilters()
  const request = useRequest(useCallback(() => load(filters), [load, filters]))
  const [editing, setEditing] = useState(null)
  const [deleting, setDeleting] = useState(null)

  function finish(message) {
    setEditing(null)
    setDeleting(null)
    notify(message)
    request.reload()
  }

  return {
    ...request,
    filters,
    setFilter,
    clearFilters,
    editing,
    setEditing,
    deleting,
    setDeleting,
    finish,
  }
}
