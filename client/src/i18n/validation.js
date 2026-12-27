import { formatDate } from './format'
import t from './index'

// The browser checks forms before they are sent, but words its messages in its own
// language. This replaces them with the language of the application.
function messageFor({ validity, type, min, max, step, minLength }) {
  const text = t.validation
  const shown = (value) => (type === 'date' ? formatDate(value) : value)
  if (validity.badInput) return text.invalid
  if (validity.valueMissing) return text.required
  if (validity.typeMismatch) return text[type] ?? text.invalid
  if (validity.tooShort) return `${text.tooShort} ${minLength}.`
  if (validity.rangeUnderflow) return `${text.min} ${shown(min)}.`
  if (validity.rangeOverflow) return `${text.max} ${shown(max)}.`
  if (validity.stepMismatch) return step === '1' ? text.wholeNumber : text.step
  return text.invalid
}

export function translateValidation() {
  document.addEventListener(
    'invalid',
    ({ target }) => {
      if (target.validity.customError) return
      target.dataset.translated = 'true'
      target.setCustomValidity(messageFor(target))
    },
    true,
  )
  const clear = ({ target }) => {
    if (!target.dataset?.translated) return
    delete target.dataset.translated
    target.setCustomValidity('')
  }
  document.addEventListener('input', clear, true)
  document.addEventListener('change', clear, true)
}
