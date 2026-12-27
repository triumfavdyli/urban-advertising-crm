import { Calendar, Mail, MessageCircle, Phone, StickyNote } from 'lucide-react'
import { formatDateTime } from '../i18n/format'
import t from '../i18n'
import BusinessLink from './BusinessLink'

const ICONS = {
  Call: Phone,
  Meeting: Calendar,
  Email: Mail,
  Note: StickyNote,
  Other: MessageCircle,
}

export default function ActivityList({ activities, detailed = false, renderActions }) {
  if (activities.length === 0) return <p className="text-sm text-slate-600">{t.noActivities}</p>

  return (
    <ul className="divide-y divide-slate-200">
      {activities.map((activity) => {
        const Icon = ICONS[activity.type]
        const type = t.activityTypes[activity.type]
        const heading = [
          activity.title ? `${type}: ${activity.title}` : type,
          !detailed && activity.business?.name,
        ]
        return (
          <li key={activity.id} className="flex gap-3 py-3 first:pt-0 last:pb-0">
            <Icon size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-blue-800" />
            <div className="min-w-0 flex-1 text-sm break-words">
              <p className="font-medium">{heading.filter(Boolean).join(' · ')}</p>
              {detailed && (
                <p className="text-slate-600">
                  <BusinessLink business={activity.business} />
                  {activity.contact && ` · ${activity.contact.fullName}`}
                </p>
              )}
              <p className={`text-slate-700 ${detailed ? 'whitespace-pre-line' : 'line-clamp-2'}`}>
                {activity.description}
              </p>
              {detailed && activity.outcome && (
                <p className="whitespace-pre-line text-slate-700">
                  {t.activityFields.outcome}: {activity.outcome}
                </p>
              )}
              <p className="mt-0.5 text-slate-500">
                {formatDateTime(activity.activityDate)} · {activity.user.fullName}
              </p>
            </div>
            {renderActions && (
              <div className="flex shrink-0 items-start">{renderActions(activity)}</div>
            )}
          </li>
        )
      })}
    </ul>
  )
}
