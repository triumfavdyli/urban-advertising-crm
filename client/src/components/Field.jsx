import { useId } from 'react'
import FileInput from './FileInput'

const inputClass =
  'mt-1 w-full rounded-md border bg-surface px-3 py-2 font-normal focus:outline-2 focus:outline-blue-700'

export default function Field({ label, error, hint, as = 'input', className = '', ...props }) {
  const Input = props.type === 'file' ? FileInput : as
  const messageId = useId()
  const message = error || hint

  return (
    <label className={`block text-sm font-medium ${className}`}>
      <span>
        {label}
        {props.required && <span aria-hidden="true"> *</span>}
      </span>
      <Input
        {...props}
        aria-invalid={Boolean(error)}
        aria-describedby={message ? messageId : undefined}
        className={`${inputClass} ${error ? 'border-red-600' : 'border-slate-300'}`}
      />
      {message && (
        <span
          id={messageId}
          className={`mt-1 block font-normal ${error ? 'text-red-700' : 'text-slate-500'}`}
        >
          {message}
        </span>
      )}
    </label>
  )
}
