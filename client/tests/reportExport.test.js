import assert from 'node:assert/strict'
import { test } from 'node:test'
import readSheets from 'read-excel-file/node'
import writeExcelFile from 'write-excel-file/node'
import en from '../src/i18n/en.js'
import sq from '../src/i18n/sq.js'
import { toSheets } from '../src/services/reportExport.js'

const rows = (counts) => Object.entries(counts).map(([status, count]) => ({ status, count }))
const DATA = {
  scope: 'all',
  businessesByStatus: rows({ Prospect: 1, Lead: 2, 'Active Client': 0, Inactive: 0 }),
  businessesBySource: rows({ Partner: 3, Other: 0 }),
  leads: rows({ New: 2, Won: 1 }),
  activities: rows({ Call: 4 }),
  tasks: rows({ Pending: 0, Completed: 0 }),
  overdueTasks: 2,
  applications: rows({ Draft: 1 }),
  projects: rows({ Planned: 1 }),
  referrals: rows({ New: 1, Converted: 1 }),
  partners: [{ partnerId: 1, name: '=Ëmri "Çelësi" & <Co>', referrals: 2, converted: 1, commissions: '1234.50' }],
  commissions: [
    { status: 'Pending', count: 0, amount: '0.00' },
    { status: 'Paid', count: 1, amount: '1234.50' },
  ],
}
const SECTIONS = ['businesses', 'leads', 'activities', 'grants', 'partners']
const open = async (section, data = DATA, t = sq) =>
  readSheets(await writeExcelFile(toSheets(section, data, 'Gjithë koha', t)).toBuffer())

test('every section becomes a file with one clear worksheet per table', async () => {
  for (const t of [sq, en]) {
    for (const section of SECTIONS) {
      const sheets = await open(section, DATA, t)
      const names = sheets.map(({ sheet }) => sheet)
      assert.equal(new Set(names).size, names.length)
      assert.ok(names.every((name) => name.length <= 31), names.join())
      for (const { data } of sheets) {
        assert.equal(data[0][0], t.reportSections[section])
        assert.equal(data[2][0], `${t.period}: Gjithë koha`)
        assert.ok(data[5].every(Boolean), JSON.stringify(data[5]))
        assert.ok(data.every((row) => row.length <= data[5].length))
      }
    }
  }
})

test('numbers, percentages and amounts are stored as numbers', async () => {
  const [status, source] = await open('businesses')
  assert.deepEqual(status.data.slice(5), [
    ['Statusi', 'Numri', 'Pjesa'],
    ['Prospekt', 1, 1 / 3],
    ['Lead', 2, 2 / 3],
    ['Klient aktiv', 0, 0],
    ['Joaktiv', 0, 0],
    ['Gjithsej', 3, null],
  ])
  assert.deepEqual(source.data.slice(5), [['Burimi', 'Numri'], ['Partner', 3], ['Tjetër', 0]])

  const [referrals, commissions, partners] = await open('partners')
  assert.deepEqual(referrals.data.at(-1), ['Konvertimi', null, 0.5])
  assert.deepEqual(commissions.data.at(-1), ['I paguar', 1, 1234.5])
  assert.deepEqual(partners.data.at(-1), ['=Ëmri "Çelësi" & <Co>', 2, 1, 1234.5])
  assert.deepEqual((await open('leads'))[0].data.at(-1), ['Leads të fituara nga të gjitha', '1 / 3', null])
  assert.deepEqual((await open('activities'))[1].data[6], ['Në pritje', 0, '–'])
})

test('employees get no commissions, and empty tables are explained', async () => {
  const own = { ...DATA, scope: 'assigned', commissions: null, partners: [] }
  const sheets = await open('referrals', own)
  assert.deepEqual(sheets.map(({ sheet }) => sheet), ['Referimet', 'Partnerët'])
  assert.equal(sheets[0].data[3][0], sq.scopeAssigned)
  assert.deepEqual(sheets[1].data.at(-1), [sq.noReportPartners])
  assert.ok(!JSON.stringify(sheets).includes('omision'))
  const [activities] = await open('activities', { ...DATA, activities: rows({ Call: 0 }) })
  assert.deepEqual(activities.data.slice(5), [[sq.noData]])
})
