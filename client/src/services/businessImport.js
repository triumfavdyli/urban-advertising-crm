import en from '../i18n/en.js'
import sq from '../i18n/sq.js'
import { decodeText, parseCsv } from './csv.js'

export const IMPORT_TYPES = '.xlsx,.csv'
export const MAX_ROWS = 1000
const MAX_SIZE = 5 * 1024 * 1024
const HEADER_SEARCH = 20

export const IMPORT_FIELDS = [
  'name',
  'registrationNumber',
  'sector',
  'municipality',
  'address',
  'phone',
  'email',
  'businessSize',
  'status',
  'source',
  'notes',
  'assignedEmployeeId',
]
const REQUIRED_FIELDS = ['name', 'sector', 'municipality', 'source']
const DEFAULT_STATUS = 'Prospect'

const OTHER_NAMES = {
  name: ['Biznesi', 'Kompania', 'Emri i kompanise', 'Emri i firmes', 'Company', 'Company name'],
  registrationNumber: ['NUI', 'NRB', 'Numri unik identifikues'],
  municipality: ['Qyteti', 'City'],
  phone: ['Tel', 'Telefon', 'Phone number'],
}

const SIZES = [
  { value: '1-9', max: 9, words: ['mikro', 'micro'] },
  { value: '10-49', max: 49, words: ['vogel', 'evogel', 'ivogel', 'small'] },
  { value: '50-249', max: 249, words: ['mesme', 'emesme', 'imesem', 'medium'] },
  { value: '250+', max: Infinity, words: ['madhe', 'emadhe', 'imadh', 'large'] },
]
export const BUSINESS_SIZES = SIZES.map(({ value }) => value)

const plain = (text) =>
  String(text)
    .normalize('NFD')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '')

const usualNames = (field) => [field, sq.businessFields[field], en.businessFields[field]].map(plain)
const otherNames = (field) => (OTHER_NAMES[field] ?? []).map(plain)
const KNOWN_NAMES = new Map(
  IMPORT_FIELDS.flatMap((field) =>
    [...usualNames(field), ...otherNames(field)].map((name) => [name, field]),
  ),
)

function cellText(value) {
  if (value === null || value === undefined) return ''
  if (value instanceof Date) return value.toISOString().slice(0, 10)
  return String(value).trim()
}

const failure = (code) => Object.assign(new Error(code), { importError: code })

function findHeader(lines) {
  let best = { index: lines.findIndex((line) => line.some(Boolean)), known: 0 }
  lines.slice(0, HEADER_SEARCH).forEach((line, index) => {
    const known = new Set(line.map((name) => KNOWN_NAMES.get(plain(name))).filter(Boolean)).size
    if (known > best.known) best = { index, known }
  })
  return best
}

export function toTable(sheets) {
  const candidates = sheets.map(({ sheet, data }) => {
    const lines = data.map((line) => line.map(cellText))
    return { sheet, lines, header: findHeader(lines) }
  })
  const known = Math.max(...candidates.map(({ header }) => header.known))
  const { sheet, lines, header } = candidates.find((item) => item.header.known === known)
  const rows = lines
    .map((cells, index) => ({ number: index + 1, cells }))
    .filter(({ number, cells }) => number > header.index + 1 && cells.some(Boolean))
  if (header.index < 0 || rows.length === 0) throw failure('EMPTY')
  if (rows.length > MAX_ROWS) throw failure('TOO_MANY_ROWS')

  const width = Math.max(...lines.map((line) => line.length))
  const columns = Array.from({ length: width }, (_, index) => {
    const values = rows.map(({ cells }) => cells[index]).filter(Boolean)
    const name = lines[header.index][index] ?? ''
    return { index, name, samples: [...new Set(values)].slice(0, 3), filled: values.length }
  }).filter(({ name, filled }) => name || filled)
  return { sheet, headerRow: header.index + 1, columns, rows }
}

export async function readFile(file) {
  const type = file.name.toLowerCase().match(/\.[^.]+$/)?.[0]
  if (!IMPORT_TYPES.split(',').includes(type)) throw failure('TYPE')
  if (file.size > MAX_SIZE) throw failure('TOO_LARGE')
  let sheets
  try {
    if (type === '.csv') sheets = [{ data: parseCsv(decodeText(await file.arrayBuffer())) }]
    else {
      const { default: readSheets } = await import('read-excel-file/browser')
      sheets = await readSheets(file)
    }
  } catch {
    throw failure('UNREADABLE')
  }
  return toTable(sheets)
}

export function findColumns(columns) {
  const found = {}
  for (const field of IMPORT_FIELDS) {
    for (const names of [usualNames(field), otherNames(field)]) {
      const matches = columns.filter(({ name }) => names.includes(plain(name)))
      if (matches.length === 1) found[field] = matches[0].index
      if (matches.length) break
    }
  }
  return found
}

export const unusedColumns = (columns, found) =>
  columns.filter(({ index }) => !Object.values(found).includes(index))

export const unclearFields = (columns, found) =>
  unusedColumns(columns, found).length
    ? REQUIRED_FIELDS.filter((field) => found[field] === undefined)
    : []

const choiceLabels = {
  status: [sq.businessStatuses, en.businessStatuses],
  source: [sq.businessSources, en.businessSources],
}

function findChoice(field, text) {
  const labels = choiceLabels[field]
  return Object.keys(labels[0]).find((value) =>
    [value, ...labels.map((label) => label[value])].some((name) => plain(name) === plain(text)),
  )
}

function findSize(text) {
  const size = plain(text)
  const range = text.replace(/[–—]/g, '-').replace(/\s/g, '')
  return SIZES.find(
    ({ value, max, words }) =>
      value === range || words.includes(size) || (/^[1-9]\d*$/.test(range) && Number(range) <= max),
  )?.value
}

function findEmployee(text, employees) {
  const matches = employees.filter(({ fullName }) => plain(fullName) === plain(text))
  return matches.length === 1 ? matches[0].id : undefined
}

export function toBusinesses(rows, found, employees) {
  return rows.map(({ number, cells }) => {
    const texts = {}
    const values = {}
    const ignored = []
    for (const field of IMPORT_FIELDS) {
      const text = cells[found[field]] ?? ''
      texts[field] = text
      values[field] = text || null
    }
    values.status = texts.status ? (findChoice('status', texts.status) ?? texts.status) : DEFAULT_STATUS
    if (texts.source) values.source = findChoice('source', texts.source) ?? texts.source
    values.businessSize = findSize(texts.businessSize) ?? null
    values.assignedEmployeeId = findEmployee(texts.assignedEmployeeId, employees) ?? null
    for (const field of ['businessSize', 'assignedEmployeeId']) {
      if (texts[field] && values[field] === null) ignored.push(field)
    }
    return { number, texts, values, ignored }
  })
}
