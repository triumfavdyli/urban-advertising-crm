import t from '../i18n'
import Badge from './Badge'

const APPLICATION_COLORS = {
  'In Progress': 'blue',
  Submitted: 'blue',
  Approved: 'green',
  Rejected: 'red',
}
const REQUEST_COLORS = { 'In Progress': 'blue', Resolved: 'green', Rejected: 'red' }
const REFERRAL_COLORS = {
  Contacted: 'blue',
  Interested: 'blue',
  Converted: 'green',
  Rejected: 'red',
}
const COMMISSION_COLORS = { Approved: 'blue', Paid: 'green' }
const PROJECT_COLORS = { 'In Progress': 'blue', Completed: 'green' }

export function GrantBadge({ grant }) {
  if (grant.status === 'Open' && grant.expired) return <Badge color="red">{t.expired}</Badge>
  return (
    <Badge color={grant.status === 'Open' ? 'green' : 'neutral'}>
      {t.grantStatuses[grant.status]}
    </Badge>
  )
}

export function ApplicationBadge({ status }) {
  return <Badge color={APPLICATION_COLORS[status]}>{t.applicationStatuses[status]}</Badge>
}

export function ProjectBadge({ status }) {
  return <Badge color={PROJECT_COLORS[status]}>{t.projectStatuses[status]}</Badge>
}

export function RequestBadge({ status }) {
  return <Badge color={REQUEST_COLORS[status]}>{t.requestStatuses[status]}</Badge>
}

export function ReferralBadge({ status }) {
  return <Badge color={REFERRAL_COLORS[status]}>{t.referralStatuses[status]}</Badge>
}

export function CommissionBadge({ status }) {
  return <Badge color={COMMISSION_COLORS[status]}>{t.commissionStatuses[status]}</Badge>
}
