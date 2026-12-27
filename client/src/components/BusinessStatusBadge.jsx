import t from '../i18n'
import Badge from './Badge'

const COLORS = { Lead: 'blue', 'Active Client': 'green' }

export default function BusinessStatusBadge({ status }) {
  return <Badge color={COLORS[status]}>{t.businessStatuses[status]}</Badge>
}
