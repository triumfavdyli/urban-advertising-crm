import { Link } from 'react-router-dom'

export default function RecordList({ items, emptyText }) {
  if (items.length === 0) return <p className="text-sm text-slate-600">{emptyText}</p>
  return (
    <ul className="divide-y divide-slate-200">
      {items.map(({ id, title, detail, badge, to }) => (
        <li key={id} className="flex justify-between gap-3 py-3 text-sm first:pt-0 last:pb-0">
          <div className="min-w-0 break-words">
            <p className="font-medium">
              {to ? (
                <Link to={to} className="text-blue-800 hover:underline">
                  {title}
                </Link>
              ) : (
                title
              )}
            </p>
            <p className="text-slate-500">{detail}</p>
          </div>
          <div className="shrink-0">{badge}</div>
        </li>
      ))}
    </ul>
  )
}
