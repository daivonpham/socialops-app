import { useTranslation } from 'react-i18next'
import { formatDate } from '@/shared/i18n'
import { Button, IconRefresh, NoticeAlert } from '@/shared/ui'
import type { InstagramAccountDto } from '../api'
import { needsProfessional } from '../model/health'

/**
 * Tells the Brand when an account stopped working: access Meta ended first, then permissions a
 * login gives back, then an account turned personal (fixed in Instagram, so the button opens the
 * accounts instead of a login), and last an access about to expire.
 */
export function InstagramConnectionHealthBanner({
  accounts,
  canManage,
  reconnecting,
  onReconnect,
  onManage,
}: {
  accounts: InstagramAccountDto[]
  canManage: boolean
  reconnecting: boolean
  onReconnect: () => void
  onManage: () => void
}) {
  const { t, i18n } = useTranslation('instagram')
  const groups = {
    bannerReconnect: accounts.filter((account) => account.health === 'reconnect_required'),
    bannerPermission: accounts.filter(
      (account) => account.health === 'permission_missing' && !needsProfessional(account),
    ),
    bannerProfessional: accounts.filter(
      (account) => account.health === 'permission_missing' && needsProfessional(account),
    ),
    bannerExpiring: accounts.filter((account) => account.health === 'token_expiring'),
  }
  const kind = (Object.keys(groups) as Array<keyof typeof groups>).find((key) => groups[key].length)
  if (!kind) return null

  const affected = groups[kind]
  const names = new Intl.ListFormat(i18n.resolvedLanguage, { type: 'conjunction' }).format(
    affected.map((account) => `@${account.username}`),
  )
  const deadline =
    kind === 'bannerExpiring'
      ? affected
          .map((account) => account.reconnectBy)
          .filter((value): value is string => Boolean(value))
          .sort()[0]
      : undefined
  const description = t(`health.${kind}`, { names })

  return (
    <NoticeAlert
      noticeKey={`instagram-health:${kind}:${affected.map((item) => item.id).join()}`}
      tone="warning"
      title={
        deadline
          ? t('health.token_expiring', { date: formatDate(deadline, i18n.resolvedLanguage) })
          : t('health.bannerTitle', { count: affected.length })
      }
      description={canManage ? description : `${description} ${t('health.readOnly')}`}
      action={
        !canManage ? undefined : kind === 'bannerProfessional' ? (
          <Button size="sm" onClick={onManage}>
            {t('health.seeAccounts')}
          </Button>
        ) : (
          <Button
            size="sm"
            icon={<IconRefresh aria-hidden />}
            loading={reconnecting}
            onClick={onReconnect}
          >
            {t('health.reconnect')}
          </Button>
        )
      }
    />
  )
}
