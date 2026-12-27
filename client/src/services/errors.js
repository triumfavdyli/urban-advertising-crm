import t from '../i18n'

export function errorText(error) {
  if (!error.response) return t.errors.NETWORK
  const { code, details } = error.response.data ?? {}
  const text = t.errors[code] ?? t.errors.UNKNOWN
  if (code !== 'ACCOUNT_HAS_RECORDS') return text
  const records = Object.entries(details.records).map(
    ([name, count]) => `${t.accountRecords[name]}: ${count}`,
  )
  return `${text} ${records.join(', ')}.`
}

export function fieldErrors(error) {
  const { code, fields = {} } = error.response?.data ?? {}
  return Object.fromEntries(
    Object.keys(fields).map((name) => [
      name,
      code === 'ALREADY_EXISTS' ? t.alreadyUsed : (t.fieldHints[name] ?? t.invalidValue),
    ]),
  )
}
