import { Pencil, Trash2 } from 'lucide-react'
import t from '../i18n'
import { iconButton } from './buttonStyles'

export default function RowActions({ name, onEdit, onDelete }) {
  return (
    <>
      <button
        type="button"
        onClick={onEdit}
        aria-label={`${t.edit}: ${name}`}
        className={iconButton}
      >
        <Pencil size={16} aria-hidden="true" />
      </button>
      <button
        type="button"
        onClick={onDelete}
        aria-label={`${t.delete}: ${name}`}
        className={iconButton}
      >
        <Trash2 size={16} aria-hidden="true" />
      </button>
    </>
  )
}
