export default function StatCard({ label, value, icon, alert = false }) {
  const Icon = icon

  return (
    <div className="flex items-start justify-between gap-3 rounded-lg border border-slate-200 bg-surface p-4">
      <div>
        <dt className="text-sm text-slate-600">{label}</dt>
        <dd className={`mt-1 text-3xl font-semibold ${alert ? 'text-red-700' : ''}`}>{value}</dd>
      </div>
      <Icon size={20} aria-hidden="true" className={alert ? 'text-red-700' : 'text-blue-800'} />
    </div>
  )
}
