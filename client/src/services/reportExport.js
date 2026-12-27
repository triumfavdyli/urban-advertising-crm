const PERCENT = '0.0%'
const EURO = '#,##0.00 "€"'
const GRID = { borderColor: '#CBD5E1', borderStyle: 'thin' }
const HEAD = { ...GRID, fontWeight: 'bold', backgroundColor: '#1E3A8A', textColor: '#FFFFFF' }
const TOTAL = { ...GRID, fontWeight: 'bold', backgroundColor: '#F1F5F9' }

const sum = (rows) => rows.reduce((total, { count }) => total + count, 0)
const count = (rows, name) => rows.find(({ status }) => status === name).count
const percent = (part, whole) => (whole ? { value: part / whole, format: PERCENT } : '–')
const euro = (amount) => ({ value: Number(amount), format: EURO })

function tablesOf(section, data, t) {
  const byStatus = (rows, labels, first = t.status) => ({
    head: [first, t.count],
    rows: rows.map((row) => [labels[row.status], row.count]),
    note: sum(rows) === 0 && t.noData,
  })
  const withShare = (rows, labels) => ({
    head: [t.status, t.count, t.share],
    rows: rows.map((row) => [labels[row.status], row.count, percent(row.count, sum(rows))]),
    total: [t.total, sum(rows), null],
  })

  if (section === 'businesses') {
    return [
      {
        sheet: t.status,
        title: t.reportTables.businesses,
        ...withShare(data.businessesByStatus, t.businessStatuses),
      },
      {
        sheet: t.source,
        title: t.reportTables.sources,
        ...byStatus(data.businessesBySource, t.businessSources, t.source),
      },
    ]
  }
  if (section === 'leads') {
    const won = count(data.leads, 'Won')
    const all = sum(data.leads)
    return [
      {
        sheet: t.nav.leads,
        title: t.reportTables.leads,
        ...withShare(data.leads, t.leadStatuses),
        extra: [
          [t.conversion, null, percent(won, all)],
          [t.leadConversionText, `${won} / ${all}`, null],
        ],
      },
    ]
  }
  if (section === 'activities') {
    return [
      {
        sheet: t.nav.activities,
        title: t.reportTables.activities,
        ...byStatus(data.activities, t.activityTypes, t.activityFields.type),
      },
      {
        sheet: t.nav.tasks,
        title: t.reportTables.tasks,
        ...withShare(data.tasks, t.taskStatuses),
        extra: [[t.totals.overdueTasks, data.overdueTasks, null]],
      },
    ]
  }
  if (section === 'grants') {
    return [
      {
        sheet: t.nav.applications,
        title: t.reportTables.applications,
        ...byStatus(data.applications, t.applicationStatuses),
      },
      {
        sheet: t.nav.projects,
        title: t.reportTables.projects,
        ...withShare(data.projects, t.projectStatuses),
      },
    ]
  }
  const { referrals, partners, commissions } = data
  return [
    {
      sheet: t.nav.referrals,
      title: t.reportTables.referrals,
      ...withShare(referrals, t.referralStatuses),
      extra: [[t.conversion, null, percent(count(referrals, 'Converted'), sum(referrals))]],
    },
    commissions && {
      sheet: t.nav.commissions,
      title: t.reportTables.commissions,
      head: [t.status, t.count, t.amount],
      rows: commissions.map((row) => [t.commissionStatuses[row.status], row.count, euro(row.amount)]),
    },
    {
      sheet: t.nav.partners,
      title: t.reportTables.partners,
      head: [
        t.partner,
        t.nav.referrals,
        t.referralStatuses.Converted,
        ...(commissions ? [t.nav.commissions] : []),
      ],
      rows: partners.map((row) => [
        row.name,
        row.referrals,
        row.converted,
        ...(commissions ? [euro(row.commissions)] : []),
      ]),
      note: partners.length === 0 && t.noReportPartners,
    },
  ].filter(Boolean)
}

function toCell(content, column, style) {
  const cell = content !== null && typeof content === 'object' ? content : { value: content }
  return { ...cell, ...style, align: column ? 'right' : 'left' }
}

function widthOf(content) {
  if (content === null) return 0
  if (typeof content !== 'object') return String(content).length
  return content.format === EURO ? content.value.toFixed(2).length + 5 : 7
}

export function toSheets(section, data, period, t) {
  return tablesOf(section, data, t).map(({ sheet, title, head, rows, total, extra = [], note }) => {
    const line = (cells, style) => cells.map((cell, column) => toCell(cell, column, style))
    const intro = [
      [{ value: t.reportSections[section], fontWeight: 'bold', fontSize: 16, height: 24 }],
      [{ value: title, fontWeight: 'bold', fontSize: 12 }],
      [{ value: `${t.period}: ${period}` }],
      [{ value: data.scope === 'all' ? t.scopeAll : t.scopeAssigned }],
      [],
    ]
    const content = [head, ...rows, ...(total ? [total] : []), ...extra]
    return {
      sheet,
      data: [
        ...intro,
        ...(note ? [[{ value: note }]] : [line(head, HEAD), ...rows.map((row) => line(row, GRID))]),
        ...(total ? [line(total, TOTAL)] : []),
        ...(extra.length ? [[], ...extra.map((row) => line(row, GRID))] : []),
      ],
      columns: head.map((_, column) => ({
        width: Math.max(column ? 14 : 28, ...content.map((row) => widthOf(row[column]) + 3)),
      })),
      stickyRowsCount: note ? undefined : intro.length + 1,
    }
  })
}

export async function saveReport(section, data, { from, to, period }, t) {
  const { default: writeExcelFile } = await import('write-excel-file/browser')
  const fileName = [section, from, to].filter(Boolean).join('_')
  await writeExcelFile(toSheets(section, data, period, t), { fontFamily: 'Calibri', fontSize: 11 }).toFile(
    `${fileName}.xlsx`,
  )
}
