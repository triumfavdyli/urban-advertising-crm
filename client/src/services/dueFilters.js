export function dueParams(due) {
  const day = new Date()
  day.setHours(0, 0, 0, 0)
  const inDays = (days) => {
    const date = new Date(day)
    date.setDate(date.getDate() + days)
    return date.toISOString()
  }
  if (due === 'overdue') return { overdue: 'true' }
  if (due === 'today') return { dueFrom: inDays(0), dueTo: inDays(1) }
  if (due === 'week') return { dueFrom: inDays(0), dueTo: inDays(7) }
  return {}
}
