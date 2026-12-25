import { useContext, useState } from 'react'
import { AuthContext } from '@/shared/auth'
import { closeNotice, isNoticeClosed } from './closedNotices'
import { Alert, type AlertProps } from './primitives/Alert'

/** Something to know is read once; something still broken is told again after a few days. */
const CLOSED_DAYS: Record<AlertProps['tone'], number> = {
  info: 90,
  success: 90,
  warning: 3,
  error: 3,
}

/**
 * A notice standing on a page, which the person can close. It stays closed across pages and
 * reloads. `noticeKey` names the situation it tells of, such as the kind of problem and the
 * accounts it touches: a new situation has a new key and shows again. Errors of a form or a
 * request, and text explaining why something is disabled, stay a plain `Alert`.
 */
export function NoticeAlert({
  noticeKey,
  ...alert
}: Omit<AlertProps, 'closable' | 'onClose' | 'pillAction' | 'variant'> & { noticeKey: string }) {
  const userId = useContext(AuthContext)?.user?.id ?? 'anonymous'
  // Also kept here, for a browser that refuses to store it.
  const [closedKey, setClosedKey] = useState<string | null>(null)
  if (closedKey === noticeKey || isNoticeClosed(userId, noticeKey)) return null

  return (
    <Alert
      key={noticeKey}
      {...alert}
      variant="soft"
      closable
      onClose={() => {
        closeNotice(userId, noticeKey, CLOSED_DAYS[alert.tone])
        setClosedKey(noticeKey)
      }}
    />
  )
}
