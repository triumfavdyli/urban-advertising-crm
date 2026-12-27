import { useCallback, useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'

export function useUnreadCount(api) {
  const { pathname } = useLocation()
  const [unread, setUnread] = useState(0)

  const refresh = useCallback(() => {
    api?.getUnreadCount().then(setUnread, () => {})
  }, [api])

  useEffect(refresh, [refresh, pathname])
  return { unread, refresh }
}
