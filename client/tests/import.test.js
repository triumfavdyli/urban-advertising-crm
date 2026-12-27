import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import readSheets from 'read-excel-file/node'
import {
  IMPORT_FIELDS,
  findColumns,
  toBusinesses,
  toTable,
  unclearFields,
} from '../src/services/businessImport.js'
import { decodeText, parseCsv } from '../src/services/csv.js'
import { periodDays } from '../src/services/periods.js'

test('CSV files are read with quotes, line breaks and any usual separator', () => {
  assert.deepEqual(parseCsv('a;b\r\n"x;1";"say ""hi""\nthere"\r\n'), [
    ['a', 'b'],
    ['x;1', 'say "hi"\nthere'],
    [''],
  ])
  assert.deepEqual(parseCsv('a,b\n1,'), [['a', 'b'], ['1', '']])
  assert.deepEqual(parseCsv('a\tb'), [['a', 'b']])
  assert.deepEqual(parseCsv('"a;b;c",d'), [['a;b;c', 'd']])
})

test('CSV files in both encodings of Excel are read', () => {
  assert.equal(decodeText(new TextEncoder().encode('\uFEFFPejë')), 'Pejë')
  assert.equal(decodeText(new Uint8Array([0x50, 0x65, 0x6a, 0xeb])), 'Pejë')
})

const table = (...lines) => toTable([{ sheet: 'Data', data: lines }])
const EMPLOYEES = [
  { id: 7, fullName: 'Ana Test' },
  { id: 8, fullName: 'Ben Same' },
  { id: 9, fullName: 'Ben Same' },
]

test('the Excel template: every value arrives in its own field, unchanged', async () => {
  const file = readFileSync(new URL('test_business_import.xlsx', import.meta.url))
  const { sheet, headerRow, columns, rows } = toTable(await readSheets(file))
  assert.deepEqual([sheet, headerRow, rows.length], ['Bizneset', 1, 3])
  const found = findColumns(columns)
  assert.deepEqual(Object.keys(found), IMPORT_FIELDS)
  assert.deepEqual(Object.values(found), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11])
  assert.deepEqual(unclearFields(columns, found), [])

  const [first, second, third] = toBusinesses(rows, found, EMPLOYEES)
  const same = {
    name: 'Test Biznesi ABC',
    registrationNumber: '999888777',
    sector: 'Teknologji',
    municipality: 'Gjilan',
    address: 'Rr. Nëna Terezë',
    phone: '+38344111222',
    email: 'abc@example.com',
    notes: 'Biznes testues për import',
  }
  assert.deepEqual(first, {
    number: 2,
    texts: {
      ...same,
      businessSize: 'E vogël',
      status: 'Prospekt',
      source: 'Kontakt i drejtpërdrejtë',
      assignedEmployeeId: '',
    },
    values: {
      ...same,
      businessSize: '10-49',
      status: 'Prospect',
      source: 'Direct Contact',
      assignedEmployeeId: null,
    },
    ignored: [],
  })
  assert.equal(second.values.businessSize, '50-249')
  assert.equal(second.values.source, 'Referral')
  assert.deepEqual([third.number, third.values.name, third.values.source], [4, null, 'Website'])
})

test('the column names are found below a title, on any sheet, in any order', () => {
  const found = toTable([
    { sheet: 'Info', data: [['Read this'], ['Komuna']] },
    { sheet: 'List', data: [['Title'], [], [null, 'KOMUNA', 'emri i biznesit'], [], [1, 'Pejë', 'A']] },
  ])
  assert.deepEqual([found.sheet, found.headerRow], ['List', 3])
  assert.deepEqual(findColumns(found.columns), { name: 2, municipality: 1 })
  assert.equal(found.rows[0].number, 5)
})

test('empty rows are skipped, and files without data or with too much are refused', () => {
  const { columns, rows } = table(['Emri', null, 'X'], ['A', null, 5], [], ['B', 'extra', null])
  assert.deepEqual(rows, [
    { number: 2, cells: ['A', '', '5'] },
    { number: 4, cells: ['B', 'extra', ''] },
  ])
  assert.equal(columns.length, 3)
  assert.throws(() => table(['Emri'], []), { importError: 'EMPTY' })
  assert.throws(() => table(), { importError: 'EMPTY' })
  assert.throws(() => table(['a'], ...Array(1001).fill(['x'])), { importError: 'TOO_MANY_ROWS' })
})

test('columns are found by their name, and doubtful ones are not guessed', () => {
  const columns = (...names) => names.map((name, index) => ({ name, index }))
  const usual = columns('Komuna', 'NUI', 'EMAIL', 'Qyteti', 'Company')
  assert.deepEqual(findColumns(usual), { name: 4, registrationNumber: 1, municipality: 0, email: 2 })

  const doubtful = columns('Komuna', 'Sektori', 'Komuna', 'Emri', 'Burimi')
  const found = findColumns(doubtful)
  assert.deepEqual(found, { sector: 1, source: 4 })
  assert.deepEqual(unclearFields(doubtful, found), ['name', 'municipality'])

  const short = columns('Emri i biznesit', 'Sektori')
  assert.deepEqual(unclearFields(short, findColumns(short)), [])
})

test('known values are translated, unknown ones are never guessed', () => {
  const found = { businessSize: 0, status: 1, source: 2, assignedEmployeeId: 3 }
  const convert = (...cells) => {
    const [{ values, ignored }] = toBusinesses([{ number: 2, cells }], found, EMPLOYEES)
    return [values.businessSize, values.status, values.source, values.assignedEmployeeId, ignored]
  }
  assert.deepEqual(convert('E MADHE', 'klient aktiv', 'Fushate', 'ana test'), [
    '250+',
    'Active Client',
    'Campaign',
    7,
    [],
  ])
  assert.deepEqual(convert('', '', '', ''), [null, 'Prospect', null, null, []])
  assert.deepEqual(convert('Gjigante', 'Aktiv', 'Web', 'Ben Same'), [
    null,
    'Aktiv',
    'Web',
    null,
    ['businessSize', 'assignedEmployeeId'],
  ])
  const sizes = {
    '1-9': ['1 – 9', 'Mikro', 'micro', '1', '9'],
    '10-49': ['10-49', 'E vogël', 'i vogel', 'Small', '10', '49'],
    '50-249': ['50 - 249', 'E mesme', 'medium', '50', '249'],
    '250+': ['250+', 'Large', '250', '1000'],
    null: ['0', '-5', '10-50', 'shumë', '2026-09-01', '12.5'],
  }
  for (const [size, texts] of Object.entries(sizes)) {
    for (const text of texts) assert.equal(String(convert(text)[0]), size, text)
  }
  const statuses = { Prospekt: 'Prospect', Lead: 'Lead', Joaktiv: 'Inactive' }
  for (const [text, value] of Object.entries(statuses)) assert.equal(convert('', text)[1], value)
  const sources = {
    Partner: 'Partner',
    Rekomandim: 'Referral',
    'Faqja e internetit': 'Website',
    'Rrjetet sociale': 'Social Media',
    Tjetër: 'Other',
  }
  for (const [text, value] of Object.entries(sources)) assert.equal(convert('', '', text)[2], value)
})

test('periods begin and end on the right days', () => {
  const day = new Date(2027, 0, 15)
  assert.deepEqual(periodDays('month', day), { from: '2027-01-01', to: '2027-01-31' })
  assert.deepEqual(periodDays('lastMonth', day), { from: '2026-12-01', to: '2026-12-31' })
  assert.deepEqual(periodDays('year', day), { from: '2027-01-01', to: '2027-12-31' })
  assert.deepEqual(periodDays('all', day), {})
})
