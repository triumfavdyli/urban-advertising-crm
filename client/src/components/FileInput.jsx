import { useState } from 'react'
import t from '../i18n'

// The browser words its own file button in its own language, so the real input is
// hidden and this text is shown instead. The surrounding label opens the file window.
export default function FileInput({ className, onChange, ...props }) {
  const [names, setNames] = useState('')

  function handleChange(event) {
    setNames([...event.target.files].map((file) => file.name).join(', '))
    onChange?.(event)
  }

  return (
    <span className="relative block">
      <input {...props} type="file" onChange={handleChange} className="peer absolute inset-0 opacity-0" />
      <span
        aria-hidden="true"
        className={`flex flex-wrap items-center gap-3 peer-focus-visible:outline-2 peer-focus-visible:outline-blue-700 ${className}`}
      >
        <span className="rounded bg-slate-100 px-2 py-0.5 font-medium">{t.chooseFile}</span>
        <span className="min-w-0 break-all">{names || t.noFileChosen}</span>
      </span>
    </span>
  )
}
