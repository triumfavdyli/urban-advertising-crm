export default function DetailRows({ rows, labels }) {
  return (
    <dl className="divide-y divide-slate-200 text-sm">
      {Object.entries(rows).map(([name, value]) => (
        <div key={name} className="flex justify-between gap-6 py-2.5 first:pt-0 last:pb-0">
          <dt className="shrink-0 text-slate-600">{labels[name]}</dt>
          <dd className="min-w-0 text-right font-medium break-words whitespace-pre-line">
            {value || '–'}
          </dd>
        </div>
      ))}
    </dl>
  )
}
