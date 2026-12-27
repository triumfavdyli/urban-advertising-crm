import { Search } from 'lucide-react'
import t from '../i18n'
import { secondaryButton } from './buttonStyles'

export default function SearchForm({ label, value = '', onSearch }) {
  function handleSubmit(event) {
    event.preventDefault()
    onSearch(new FormData(event.currentTarget).get('search').trim())
  }

  return (
    <form key={value} role="search" onSubmit={handleSubmit} className="flex gap-2">
      <input
        type="search"
        name="search"
        defaultValue={value}
        aria-label={label}
        placeholder={label}
        className="min-w-0 flex-1 rounded-md border border-slate-300 bg-surface px-3 py-2 text-sm focus:outline-2 focus:outline-blue-700"
      />
      <button type="submit" className={secondaryButton}>
        <Search size={16} aria-hidden="true" />
        {t.search}
      </button>
    </form>
  )
}
