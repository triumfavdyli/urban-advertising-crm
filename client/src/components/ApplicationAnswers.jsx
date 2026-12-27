import { formatMoney } from '../i18n/format'
import t from '../i18n'
import DetailRows from './DetailRows'
import Panel from './Panel'

export default function ApplicationAnswers({ application, submittedBy }) {
  if (!application.contactName) return null
  return (
    <Panel title={t.clientAnswers}>
      <DetailRows
        labels={t.applicationFields}
        rows={{
          ...(submittedBy && { submittedBy }),
          contactName: application.contactName,
          contactEmail: application.contactEmail,
          contactPhone: application.contactPhone,
          requestedAmount: formatMoney(application.requestedAmount),
        }}
      />
      {['reason', 'projectDescription'].map((name) => (
        <div key={name} className="mt-4 border-t border-slate-200 pt-4 text-sm">
          <h3 className="text-slate-600">{t.applicationFields[name]}</h3>
          <p className="mt-1 break-words whitespace-pre-line">{application[name]}</p>
        </div>
      ))}
    </Panel>
  )
}
