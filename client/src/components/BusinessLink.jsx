import { Link } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'

export default function BusinessLink({ business }) {
  const { user } = useAuth()
  const canOpen = user.role === 'admin' || business.assignedEmployeeId === user.id
  if (!canOpen) return business.name
  return (
    <Link to={`/crm/businesses/${business.id}`} className="text-blue-800 hover:underline">
      {business.name}
    </Link>
  )
}
