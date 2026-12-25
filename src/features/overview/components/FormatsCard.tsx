import { useTranslation } from 'react-i18next'
import type { AppLocale } from '@/shared/i18n'
import { formatAverage, formatPercent } from '@/shared/lib/analyticsFormat'
import { DashboardCard } from '@/shared/ui'
import type { OverviewDetailsDto } from '../api'
import { PLATFORM_META } from '../model/platforms'
import { PlatformIcon } from '@/features/social-accounts'

/** What one post of each format earns on each platform, best engagement rate first. */
export function FormatsCard({
  formats,
  className,
}: {
  formats: OverviewDetailsDto['formats']
  className?: string
}) {
  const { t, i18n } = useTranslation('overview')
  const locale = i18n.resolvedLanguage as AppLocale
  const maxRate = Math.max(...formats.map((item) => item.engagementRate), 0)

  return (
    <DashboardCard
      className={className}
      title={t('formats.title')}
      description={t('formats.description')}
      hint={t('kpiHints.engagementRate')}
    >
      {formats.length ? (
        <ul className="grid gap-3">
          {formats.map((item) => (
            <li key={`${item.platform}:${item.format}`} className="grid gap-2">
              <div className="flex items-center justify-between gap-3">
                <span className="flex min-w-0 items-center gap-2">
                  <PlatformIcon
                    platform={item.platform}
                    label={t(`platformNames.${item.platform}`)}
                  />
                  <span className="truncate text-label-md text-text-primary">
                    {t(`formats.names.${item.format as 'video'}`, { defaultValue: item.format })}
                  </span>
                  <span className="shrink-0 text-caption text-text-tertiary">
                    {t('formats.posts', { count: item.posts })}
                  </span>
                </span>
                <span className="shrink-0 text-label-md tabular-nums text-brand-700">
                  {formatPercent(item.engagementRate, locale)}
                </span>
              </div>
              <span
                aria-hidden
                className="block h-2 overflow-hidden rounded-pill bg-bg-surface-muted"
              >
                <span
                  className={`block h-full rounded-pill ${PLATFORM_META[item.platform].bgClassName}`}
                  style={{ width: `${maxRate ? (item.engagementRate / maxRate) * 100 : 0}%` }}
                />
              </span>
              <span className="text-caption text-text-tertiary">
                {t('formats.averages', {
                  views: formatAverage(item.averageViews, locale),
                  engagements: formatAverage(item.averageEngagements, locale),
                })}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-body-sm text-text-tertiary">{t('formats.empty')}</p>
      )}
    </DashboardCard>
  )
}
