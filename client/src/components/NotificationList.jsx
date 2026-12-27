import { Check, ChevronRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { formatDateTime } from '../i18n/format'
import t, { language } from '../i18n'
import en from '../i18n/en'
import { translateNotification } from '../i18n/notifications'
import sq from '../i18n/sq'
import { notificationPath } from '../services/notificationLinks'
import Badge from './Badge'
import { secondaryButton } from './buttonStyles'

const inLanguage = (notification) =>
  language === 'en' ? translateNotification(notification, sq, en) : notification

export default function NotificationList({ notifications, onRead }) {
  const { user } = useAuth()
  if (notifications.length === 0) {
    return <p className="text-sm text-slate-600">{t.noNotifications}</p>
  }
  return (
    <ul className="-mx-3 divide-y divide-slate-200">
      {notifications.map(inLanguage).map((notification) => {
        const { id, title, message, isRead, createdAt } = notification
        const path = notificationPath(notification, user.role)
        return (
          <li
            key={id}
            className={`relative flex flex-wrap items-start justify-between gap-3 px-3 py-3 text-sm ${
              path ? 'group hover:bg-blue-50' : ''
            }`}
          >
            <div className="min-w-0 flex-1 basis-60 break-words">
              <p className="flex flex-wrap items-center gap-2 font-medium">
                {path ? (
                  <Link
                    to={path}
                    className="group-hover:text-blue-800 group-hover:underline after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-blue-700"
                  >
                    {title}
                  </Link>
                ) : (
                  title
                )}
                {!isRead && <Badge color="blue">{t.unread}</Badge>}
              </p>
              <p className="text-slate-700">{message}</p>
              <p className="text-slate-600">{formatDateTime(createdAt)}</p>
            </div>
            {onRead && !isRead && (
              <button
                type="button"
                onClick={() => onRead(id)}
                className={`relative ${secondaryButton}`}
              >
                <Check size={16} aria-hidden="true" />
                {t.markRead}
              </button>
            )}
            {path && (
              <ChevronRight
                size={18}
                aria-hidden="true"
                className="self-center text-slate-500 group-hover:text-blue-800"
              />
            )}
          </li>
        )
      })}
    </ul>
  )
}
