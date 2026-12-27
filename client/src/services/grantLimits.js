import { formatMoney } from '../i18n/format'
import t from '../i18n'

export function requestLimits({ minAmount, maxAmount, amount }) {
  const min = Number(minAmount) || null
  const max = maxAmount ?? amount
  const text = [min && `${t.from} ${formatMoney(min)}`, max && `${t.upTo} ${formatMoney(max)}`]
  return { min, max, text: text.filter(Boolean).join(' ') }
}
