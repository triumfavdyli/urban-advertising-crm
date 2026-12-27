import { Sparkles } from 'lucide-react'
import { useState } from 'react'
import { useRequest } from '../hooks/useRequest'
import { useSubmit } from '../hooks/useSubmit'
import { formatDate, formatMoney } from '../i18n/format'
import t from '../i18n'
import { getAiStatus, matchBusiness, summarizeGrant } from '../services/assistantService'
import { requestLimits } from '../services/grantLimits'
import { getApplicationOptions } from '../services/recordService'
import Badge from './Badge'
import { primaryButton } from './buttonStyles'
import DetailRows from './DetailRows'
import Field from './Field'
import FormError from './FormError'
import LoadState from './LoadState'
import Panel from './Panel'

const RESULT_COLORS = { met: 'green', not_met: 'red', unknown: 'neutral' }
const ASSESSMENT_COLORS = { likely: 'green', possible: 'blue', unlikely: 'red' }

export default function GrantAssistant({ grant }) {
  const { data: status, error, reload } = useRequest(getAiStatus)
  const hasText = Boolean(grant.description?.trim() || grant.eligibilityCriteria?.trim())

  return (
    <div className="lg:col-span-2">
      <Panel title={t.ai.title}>
        {!status ? (
          <LoadState error={error} onRetry={reload} />
        ) : !status.configured ? (
          <Notice>{t.errors.AI_NOT_CONFIGURED}</Notice>
        ) : !hasText ? (
          <Notice>{t.errors.GRANT_TEXT_MISSING}</Notice>
        ) : (
          <>
            <Notice>{t.ai.advisory}</Notice>
            <div className="mt-5 grid items-start gap-8 lg:grid-cols-2">
              <Summary grant={grant} />
              <Match grant={grant} />
            </div>
          </>
        )}
      </Panel>
    </div>
  )
}

function Summary({ grant }) {
  const [result, setResult] = useState(null)
  const { onSubmit, submitting, error } = useSubmit(async () => {
    setResult(null)
    setResult(await summarizeGrant(grant.id))
  })

  return (
    <section className="min-w-0">
      <h3 className="font-medium">{t.ai.summary}</h3>
      <p className="mt-1 text-sm text-slate-600">{t.ai.summaryText}</p>
      <form onSubmit={onSubmit} className="mt-3 space-y-3">
        <AskButton submitting={submitting}>{t.ai.summarize}</AskButton>
        <FormError>{error}</FormError>
      </form>
      <div aria-live="polite">
        {result && (
          <div className="mt-5 space-y-5 text-sm">
            <p className="break-words whitespace-pre-line">{result.summary}</p>
            <Block title={t.ai.fromCrm}>
              <DetailRows
                labels={t.grantFields}
                rows={{
                  deadline: grant.deadline && formatDate(grant.deadline),
                  amount: grant.amount && formatMoney(grant.amount),
                  requestLimits: requestLimits(grant).text,
                }}
              />
            </Block>
            {['criteria', 'documents', 'deadlines', 'amounts'].map((name) => (
              <Block key={name} title={t.ai[name]}>
                <QuotedList items={result[name]} />
              </Block>
            ))}
            <TextList title={t.ai.missing} items={result.missing} />
            <TextList title={t.ai.checks} items={result.checks} />
          </div>
        )}
      </div>
    </section>
  )
}

function Match({ grant }) {
  const { data: options, error: loadError, reload } = useRequest(getApplicationOptions)
  const [result, setResult] = useState(null)
  const { onSubmit, submitting, error } = useSubmit(async ({ businessId }) => {
    setResult(null)
    setResult(await matchBusiness(grant.id, Number(businessId)))
  })

  return (
    <section className="min-w-0">
      <h3 className="font-medium">{t.ai.match}</h3>
      <p className="mt-1 text-sm text-slate-600">{t.ai.matchText}</p>
      {!options ? (
        <div className="mt-3">
          <LoadState error={loadError} onRetry={reload} />
        </div>
      ) : (
        <form onSubmit={onSubmit} className="mt-3 space-y-3">
          <fieldset disabled={submitting}>
            <Field
              as="select"
              name="businessId"
              label={t.business}
              required
              defaultValue=""
              onChange={() => setResult(null)}
            >
              <option value="">{t.choose}</option>
              {options.businesses.map((business) => (
                <option key={business.id} value={business.id}>
                  {business.name}
                </option>
              ))}
            </Field>
          </fieldset>
          <AskButton submitting={submitting}>{t.ai.compare}</AskButton>
          <FormError>{error}</FormError>
        </form>
      )}
      <div aria-live="polite">{result && <MatchResult result={result} />}</div>
    </section>
  )
}

function MatchResult({ result }) {
  return (
    <div className="mt-5 space-y-5 text-sm">
      <div>
        <p className="flex flex-wrap items-center gap-2 font-medium">
          {t.ai.assessment}:
          <Badge color={ASSESSMENT_COLORS[result.assessment]}>
            {t.ai.assessments[result.assessment]}
          </Badge>
        </p>
        <p className="mt-2 break-words whitespace-pre-line">{result.explanation}</p>
      </div>
      {result.warnings.length > 0 && (
        <ul className="list-disc space-y-1 rounded-md bg-red-50 py-2 pr-3 pl-7 text-red-800">
          {result.warnings.map((name) => (
            <li key={name}>{t.ai.warnings[name]}</li>
          ))}
        </ul>
      )}
      <Block title={t.ai.criteria}>
        <QuotedList items={result.criteria} />
      </Block>
      <TextList title={t.ai.missing} items={result.missing} />
      <TextList title={t.ai.checks} items={result.checks} />
    </div>
  )
}

function AskButton({ submitting, children }) {
  return (
    <button type="submit" disabled={submitting} className={primaryButton}>
      <Sparkles size={16} aria-hidden="true" />
      {submitting ? t.ai.working : children}
    </button>
  )
}

function Notice({ children }) {
  return <p className="rounded-md bg-blue-50 px-3 py-2 text-sm">{children}</p>
}

function Block({ title, children }) {
  return (
    <div>
      <h4 className="mb-2 font-medium">{title}</h4>
      {children}
    </div>
  )
}

function QuotedList({ items }) {
  if (items.length === 0) return <p className="text-slate-600">{t.ai.notInText}</p>
  return (
    <ul className="space-y-3">
      {items.map((item, index) => (
        <li key={index} className="border-l-2 border-slate-200 pl-3 break-words">
          <p>
            {item.text}{' '}
            {item.result && (
              <Badge color={RESULT_COLORS[item.result]}>{t.ai.results[item.result]}</Badge>
            )}
          </p>
          {item.reason && <p className="text-slate-600">{item.reason}</p>}
          {item.verified ? (
            <p className="text-slate-500">“{item.quote}”</p>
          ) : (
            <p className="text-red-700">{t.ai.notVerified}</p>
          )}
        </li>
      ))}
    </ul>
  )
}

function TextList({ title, items }) {
  if (items.length === 0) return null
  return (
    <Block title={title}>
      <ul className="list-disc space-y-1 pl-5 break-words">
        {items.map((item, index) => (
          <li key={index}>{item}</li>
        ))}
      </ul>
    </Block>
  )
}
