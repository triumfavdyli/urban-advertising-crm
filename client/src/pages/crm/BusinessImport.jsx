import { CircleCheck, CircleX, CopyX } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import Badge from '../../components/Badge'
import { primaryButton, secondaryButton } from '../../components/buttonStyles'
import Field from '../../components/Field'
import FilterSelect from '../../components/FilterSelect'
import FormError from '../../components/FormError'
import Pagination from '../../components/Pagination'
import Panel from '../../components/Panel'
import StatCard from '../../components/StatCard'
import { useAuth } from '../../hooks/useAuth'
import { useSubmit } from '../../hooks/useSubmit'
import t from '../../i18n'
import {
  BUSINESS_SIZES,
  IMPORT_FIELDS,
  IMPORT_TYPES,
  findColumns,
  readFile,
  toBusinesses,
  unclearFields,
  unusedColumns,
} from '../../services/businessImport'
import { getBusinessOptions, importBusinesses, previewImport } from '../../services/businessService'
import { errorText } from '../../services/errors'

const PAGE_SIZE = 20
const RESULT_COLORS = { ready: 'blue', imported: 'green', duplicate: 'neutral', invalid: 'red' }

function choicesOf(field, employees) {
  if (field === 'status') return t.businessStatuses
  if (field === 'source') return t.businessSources
  if (field === 'businessSize') {
    return Object.fromEntries(BUSINESS_SIZES.map((size) => [size, `${size} ${t.importEmployees}`]))
  }
  if (field === 'assignedEmployeeId') {
    return Object.fromEntries(employees.map(({ id, fullName }) => [id, fullName]))
  }
  return null
}

export default function BusinessImport() {
  const { user } = useAuth()
  const [unclear, setUnclear] = useState(null)
  const [preview, setPreview] = useState(null)
  const [finished, setFinished] = useState(null)
  const step = finished ? 2 : preview ? 1 : 0

  function restart() {
    setUnclear(null)
    setPreview(null)
    setFinished(null)
  }

  async function check(file, found) {
    const isAdmin = user.role === 'admin'
    const employees = isAdmin ? (await getBusinessOptions()).employees : [user]
    const businesses = toBusinesses(file.rows, found, employees)
    if (!isAdmin) {
      for (const business of businesses) {
        business.values.assignedEmployeeId = user.id
        business.ignored = business.ignored.filter((field) => field !== 'assignedEmployeeId')
      }
    }
    const results = await previewImport({ rows: businesses.map(({ values }) => values) })
    setPreview({ file, found, businesses, employees, results })
  }

  async function read(chosen) {
    const file = { name: chosen.name, ...(await readFile(chosen)) }
    const found = findColumns(file.columns)
    if (unclearFields(file.columns, found).length) setUnclear({ file, found })
    else await check(file, found)
  }

  return (
    <>
      <h1 className="text-2xl font-semibold">{t.importBusinesses}</h1>
      <ol className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm">
        {t.importSteps.map((label, index) => (
          <li
            key={label}
            aria-current={index === step ? 'step' : undefined}
            className={index === step ? 'font-semibold' : 'text-slate-600'}
          >
            {index + 1}. {label}
          </li>
        ))}
      </ol>
      <div className="mt-6">
        {step === 0 && !unclear && <FileStep onRead={read} />}
        {step === 0 && unclear && (
          <UnclearColumns
            {...unclear}
            onBack={restart}
            onChosen={(found) => check(unclear.file, found)}
          />
        )}
        {step === 1 && <Preview {...preview} onBack={restart} onImported={setFinished} />}
        {step === 2 && (
          <>
            <Results {...finished} isFinished />
            <div className="mt-6 flex flex-wrap gap-3">
              <Link to="/crm/businesses" className={primaryButton}>
                {t.nav.businesses}
              </Link>
              <button type="button" onClick={restart} className={secondaryButton}>
                {t.importAnother}
              </button>
            </div>
          </>
        )}
      </div>
    </>
  )
}

function FileStep({ onRead }) {
  const [error, setError] = useState('')
  const [reading, setReading] = useState(false)

  async function read(event) {
    const [chosen] = event.target.files
    event.target.value = ''
    if (!chosen) return
    setError('')
    setReading(true)
    try {
      await onRead(chosen)
    } catch (err) {
      setError(t.importErrors[err.importError] ?? errorText(err))
      setReading(false)
    }
  }

  return (
    <div className="max-w-3xl space-y-4 rounded-lg border border-slate-200 bg-surface p-5">
      <Field
        label={t.importFile}
        type="file"
        accept={IMPORT_TYPES}
        disabled={reading}
        onChange={read}
        hint={t.importFileHint}
      />
      {reading && <p role="status">{t.checking}</p>}
      <FormError>{error}</FormError>
      <p className="text-sm text-slate-600">{t.importInfo}</p>
    </div>
  )
}

function UnclearColumns({ file, found, onBack, onChosen }) {
  const { onSubmit, submitting, error } = useSubmit((form) => {
    const chosen = Object.entries(form).filter(([, column]) => column !== '')
    return onChosen({ ...found, ...Object.fromEntries(chosen.map(([k, v]) => [k, Number(v)])) })
  })

  return (
    <form
      onSubmit={onSubmit}
      className="max-w-3xl space-y-4 rounded-lg border border-slate-200 bg-surface p-5"
    >
      <p className="text-sm">{t.importUnclear}</p>
      {unclearFields(file.columns, found).map((field) => (
        <Field key={field} as="select" name={field} label={t.businessFields[field]}>
          <option value="">{t.importNotInFile}</option>
          {unusedColumns(file.columns, found).map(({ index, name, samples }) => (
            <option key={index} value={index}>
              {name || `${t.importColumn} ${index + 1}`} ({samples.map(shorten).join(', ')})
            </option>
          ))}
        </Field>
      ))}
      <FormError>{error}</FormError>
      <div className="flex flex-wrap justify-end gap-3">
        <button type="button" onClick={onBack} className={secondaryButton}>
          {t.importOtherFile}
        </button>
        <button type="submit" disabled={submitting} className={primaryButton}>
          {t.importPreview}
        </button>
      </div>
    </form>
  )
}

const shorten = (text) => (text.length > 25 ? `${text.slice(0, 25)}…` : text)

function Preview({ onBack, onImported, ...preview }) {
  const { user } = useAuth()
  const { file, found, employees, results } = preview
  const [employeeId, setEmployeeId] = useState('')
  const [state, setState] = useState({ busy: false, error: '' })

  const businesses = preview.businesses.map((business) => ({
    ...business,
    values: {
      ...business.values,
      assignedEmployeeId: business.values.assignedEmployeeId ?? (Number(employeeId) || null),
    },
  }))
  const ready = results.filter(({ result }) => result === 'ready').length
  const unnumbered = businesses.filter(
    ({ values }, index) => results[index].result === 'ready' && !values.registrationNumber,
  ).length
  const ignored = new Set(
    businesses.flatMap(({ ignored: fields, texts }) =>
      fields.map((field) => `${t.businessFields[field]} “${shorten(texts[field])}”`),
    ),
  )
  const unused = unusedColumns(file.columns, found).map(
    ({ index, name }) => name || `${t.importColumn} ${index + 1}`,
  )
  const notes = [
    unused.length > 0 && `${t.importUnused}: ${unused.join(', ')}.`,
    ignored.size > 0 && `${t.importIgnored}: ${[...ignored].slice(0, 10).join(', ')}.`,
    unnumbered > 0 && `${t.importWithoutNumber}: ${unnumbered}.`,
  ].filter(Boolean)

  async function store() {
    setState({ busy: true, error: '' })
    try {
      const stored = await importBusinesses({ rows: businesses.map(({ values }) => values) })
      onImported({ ...preview, businesses, results: stored })
    } catch (error) {
      setState({ busy: false, error: errorText(error) })
    }
  }

  return (
    <>
      <p className="mb-4 text-sm break-words text-slate-600">
        {file.name} · {t.importTotal}: {file.rows.length}
      </p>
      <Results {...preview} businesses={businesses} />
      {notes.length > 0 && (
        <ul className="mt-4 space-y-1 rounded-md bg-blue-50 px-3 py-2 text-sm">
          {notes.map((note) => (
            <li key={note} className="wrap-anywhere">
              {note}
            </li>
          ))}
        </ul>
      )}
      <div className="mt-4">
        <FormError>{state.error}</FormError>
      </div>
      <div className="mt-4 flex flex-wrap items-end gap-3">
        <button
          type="button"
          disabled={ready === 0 || state.busy}
          onClick={store}
          className={primaryButton}
        >
          {state.busy ? t.importing : `${t.importBusinesses} (${ready})`}
        </button>
        <button type="button" disabled={state.busy} onClick={onBack} className={secondaryButton}>
          {t.importOtherFile}
        </button>
        {user.role === 'admin' && employees.length > 0 && (
          <Field
            as="select"
            name="employee"
            label={t.importEmployee}
            value={employeeId}
            onChange={({ target }) => setEmployeeId(target.value)}
            className="sm:ml-auto"
          >
            <option value="">{t.notAssigned}</option>
            {employees.map(({ id, fullName }) => (
              <option key={id} value={id}>
                {fullName}
              </option>
            ))}
          </Field>
        )}
      </div>
    </>
  )
}

function Results({ file, found, businesses, employees, results, isFinished = false }) {
  const [filter, setFilter] = useState('')
  const [page, setPage] = useState(1)
  const good = isFinished ? 'imported' : 'ready'
  const columns = IMPORT_FIELDS.map((field) => ({
    field,
    source: file.columns.find(({ index }) => index === found[field])?.name,
  }))
  const count = (name) => results.filter(({ result }) => result === name).length
  const rows = results
    .map((item, index) => ({ ...item, ...businesses[index] }))
    .filter(({ result }) => !filter || result === filter)
  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE))
  const icons = { [good]: CircleCheck, duplicate: CopyX, invalid: CircleX }

  return (
    <>
      <dl className="grid gap-4 sm:grid-cols-3">
        {Object.entries(icons).map(([name, icon]) => (
          <StatCard key={name} label={t.importTotals[name]} value={count(name)} icon={icon} />
        ))}
      </dl>
      <div className="mt-6">
        <Panel
          title={t.importRows}
          action={
            <div className="w-56">
              <FilterSelect
                label={t.importResult}
                value={filter}
                options={Object.keys(icons).map((name) => [name, t.importResults[name]])}
                onChange={(value) => {
                  setFilter(value)
                  setPage(1)
                }}
              />
            </div>
          }
        >
          {rows.length === 0 && <p className="text-sm text-slate-600">{t.noMatches}</p>}
          {rows.length > 0 && <p className="mb-2 text-sm text-slate-600">{t.importScroll}</p>}
          {rows.length > 0 && (
            <div
              role="region"
              aria-label={t.importRows}
              tabIndex={0}
              className="overflow-x-auto rounded-md border border-slate-200"
            >
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th scope="col" className="px-3 py-2 align-top font-medium">
                      {t.importRow}
                    </th>
                    <th scope="col" className="px-3 py-2 align-top font-medium">
                      {t.importResult}
                    </th>
                    {columns.map(({ field, source }) => (
                      <th key={field} scope="col" className="min-w-36 px-3 py-2 align-top font-medium">
                        {t.businessFields[field]}
                        {source && source !== t.businessFields[field] && (
                          <span className="block font-normal text-slate-500">“{source}”</span>
                        )}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {rows
                    .slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
                    .map(({ number, result, fields = [], texts, values }) => (
                      <tr key={number}>
                        <td className="px-3 py-2 align-top text-slate-600">{number}</td>
                        <td className="px-3 py-2 align-top whitespace-nowrap">
                          <Badge color={RESULT_COLORS[result]}>{t.importResults[result]}</Badge>
                        </td>
                        {columns.map(({ field }) => (
                          <Cell
                            key={field}
                            field={field}
                            text={texts[field]}
                            value={values[field]}
                            isWrong={fields.includes(field)}
                            employees={employees}
                          />
                        ))}
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}
          <Pagination page={page} pageCount={pageCount} onChange={setPage} />
        </Panel>
      </div>
    </>
  )
}

function Cell({ field, text, value, isWrong, employees }) {
  const choices = choicesOf(field, employees)
  const stored = value === null ? '' : (choices?.[value] ?? value)
  return (
    <td className={`max-w-72 px-3 py-2 align-top wrap-anywhere ${isWrong ? 'bg-red-50' : ''}`}>
      {text || <span className="text-slate-500">{t.importEmptyCell}</span>}
      {isWrong ? (
        <span className="mt-1 block text-red-700">{problemOf(field, text, choices)}</span>
      ) : (
        stored !== text &&
        value !== text && (
          <span className="mt-1 block text-slate-600">→ {stored || t.importEmptyCell}</span>
        )
      )}
    </td>
  )
}

function problemOf(field, text, choices) {
  if (!text) return t.importMissing
  if (choices) return `${t.importAllowed} ${Object.values(choices).join(', ')}`
  return t.fieldHints[field] ?? t.importTooLong
}
