import { language } from './index'

// Chrome has no Albanian date format and would fall back to English, so this uses
// the German numeric style, which looks the same: 25.12.2026, 19:39
const locale = language === 'en' ? 'en-GB' : 'de-DE'
const day = { day: '2-digit', month: '2-digit', year: 'numeric' }
const date = new Intl.DateTimeFormat(locale, day)
const dateTime = new Intl.DateTimeFormat(locale, { ...day, hour: '2-digit', minute: '2-digit' })

export const formatDate = (value) => date.format(new Date(value))
export const formatDateTime = (value) => dateTime.format(new Date(value))

const money = new Intl.NumberFormat(locale, { style: 'currency', currency: 'EUR' })
export const formatMoney = (value) => money.format(value)

const percent = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 })
export const formatPercent = (value) => percent.format(value)

export function toInputDateTime(value) {
  const local = new Date(value)
  local.setMinutes(local.getMinutes() - local.getTimezoneOffset())
  return local.toISOString().slice(0, 16)
}
export const fromInputDateTime = (value) => (value ? new Date(value).toISOString() : null)
