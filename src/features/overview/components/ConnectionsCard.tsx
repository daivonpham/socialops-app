import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { formatDateTime, type AppLocale } from '@/shared/i18n'
import { Avatar, DashboardCard, IconCheckCircle } from '@/shared/ui'
import type { OverviewConnection } from '../api'
import { PLATFORM_META } from '../model/platforms'
import { PlatformIcon } from '@/features/social-accounts'

/** Whether an account's figures can be trusted right now. */
export function connectionNeedsAttention(connection: OverviewConnection): boolean {
  return (
    connection.health === 'reconnect_required' ||
    connection.health === 'permission_missing' ||
    connection.sync === 'failed' ||
    connection.sync === 'stale'
  )
}

/** Every account's connection and how fresh its figures are, problems first. */
export function ConnectionsCard({
  connections,
  className,
}: {
  connections: OverviewConnection[]
  className?: string
}) {
  const { t } = useTranslation('overview')
  const rank = (item: OverviewConnection) =>
    connectionNeedsAttention(item)
      ? 0
      : item.health === 'token_expiring' || item.sync === 'syncing'
        ? 1
        : 2
  const sorted = [...connections].sort((a, b) => rank(a) - rank(b))
  const healthy = connections.every((item) => rank(item) === 2)

  return (
    <DashboardCard
      className={className}
      title={t('connections.title')}
      description={t('connections.description')}
    >
      {healthy ? (
        <p className="flex items-center gap-2 text-body-sm text-brand-700">
          <IconCheckCircle aria-hidden />
          {t('connections.allGood')}
        </p>
      ) : null}
      <ul className="grid gap-2 md:grid-cols-2 2xl:grid-cols-4">
        {sorted.map((item) => (
          <ConnectionRow key={`${item.platform}:${item.id}`} item={item} />
        ))}
      </ul>
    </DashboardCard>
  )
}

function ConnectionRow({ item }: { item: OverviewConnection }) {
  const { t, i18n } = useTranslation('overview')
  const locale = i18n.resolvedLanguage as AppLocale
  const attention = connectionNeedsAttention(item)
  const warning = item.health === 'token_expiring' || item.sync === 'syncing'
  const status =
    item.health !== 'connected'
      ? t(`connections.health.${item.health}`)
      : t(`connections.sync.${item.sync}`)
  const tone = attention ? 'text-error-700' : warning ? 'text-warning-700' : 'text-brand-700'

  return (
    <li className="flex items-center gap-3 rounded-lg border border-border-subtle px-3 py-2">
      <span className="relative shrink-0">
        <Avatar name={item.name} src={item.avatarUrl} size="sm" />
        <span className="absolute -bottom-1 -right-1 flex rounded-full bg-bg-surface p-[1px]">
          <PlatformIcon platform={item.platform} className="text-caption" />
        </span>
      </span>
      <span className="grid min-w-0 flex-1 gap-[2px]">
        <span className="truncate text-label-md text-text-primary">{item.name}</span>
        <span className={`flex items-center gap-1 text-caption ${tone}`}>
          <span aria-hidden className="size-[6px] shrink-0 rounded-full bg-current" />
          <span className="truncate">
            {status}
            {item.lastSyncedAt ? (
              <span className="text-text-tertiary">
                {' · '}
                {t('connections.lastSynced', { time: formatDateTime(item.lastSyncedAt, locale) })}
              </span>
            ) : null}
          </span>
        </span>
      </span>
      {attention || item.health === 'token_expiring' ? (
        <Link
          to={PLATFORM_META[item.platform].path}
          className="shrink-0 rounded-sm text-label-sm text-link outline-none hover:text-link-hover focus-visible:focus-ring"
        >
          {t('connections.fix')}
        </Link>
      ) : null}
    </li>
  )
}
