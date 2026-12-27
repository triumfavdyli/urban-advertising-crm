import t from '../i18n'

export default function FilterSelect({ label, value = '', options, onChange }) {
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className="w-full rounded-md border border-slate-300 bg-surface px-3 py-2 text-sm focus:outline-2 focus:outline-blue-700"
    >
      <option value="">
        {label}: {t.all}
      </option>
      {options.map(([key, text]) => (
        <option key={key} value={key}>
          {text}
        </option>
      ))}
    </select>
  )
}
