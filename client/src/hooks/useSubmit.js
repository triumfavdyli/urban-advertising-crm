import { useState } from 'react'
import { errorText, fieldErrors } from '../services/errors'

export function useSubmit(action) {
  const [state, setState] = useState({ submitting: false, error: '', fields: {} })

  async function onSubmit(event) {
    event.preventDefault()
    const values = Object.fromEntries(new FormData(event.currentTarget))
    setState({ submitting: true, error: '', fields: {} })
    try {
      await action(values)
      setState({ submitting: false, error: '', fields: {} })
    } catch (error) {
      setState({ submitting: false, error: errorText(error), fields: fieldErrors(error) })
    }
  }

  return { ...state, onSubmit }
}
