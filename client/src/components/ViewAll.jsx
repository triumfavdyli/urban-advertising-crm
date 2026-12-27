import { Link } from 'react-router-dom'
import t from '../i18n'

export default function ViewAll({ to, label = t.viewAll }) {
  return (
    <Link to={to} className="text-sm text-blue-800 hover:underline">
      {label}
    </Link>
  )
}
