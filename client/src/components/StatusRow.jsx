import t from '../i18n'

export default function StatusRow({ label, connected }) {
  const pending = connected === undefined
  const text = pending ? t.checking : connected ? t.connected : t.disconnected
  const color = pending
    ? 'bg-slate-100 text-slate-600'
    : connected
      ? 'bg-emerald-100 text-emerald-800'
      : 'bg-red-100 text-red-800'

  return (
    <li className="flex items-center justify-between gap-4 py-3">
      <span className="font-medium">{label}</span>
      <span className={`rounded-full px-3 py-1 text-sm ${color}`}>{text}</span>
    </li>
  )
}
