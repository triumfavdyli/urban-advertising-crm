export const PERIODS = ['all', 'month', 'lastMonth', 'year']

export function periodDays(name, now = new Date()) {
  const [year, month] = [now.getFullYear(), now.getMonth()]
  const day = (...parts) => {
    const date = new Date(...parts)
    const pad = (number) => String(number).padStart(2, '0')
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
  }
  if (name === 'month') return { from: day(year, month, 1), to: day(year, month + 1, 0) }
  if (name === 'lastMonth') return { from: day(year, month - 1, 1), to: day(year, month, 0) }
  if (name === 'year') return { from: day(year, 0, 1), to: day(year, 11, 31) }
  return {}
}
