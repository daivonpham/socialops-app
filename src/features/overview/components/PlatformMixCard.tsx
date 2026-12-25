import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { AppLocale } from '@/shared/i18n'
import {
  formatAverage,
  formatCompact,
  formatPercent,
  formatSigned,
} from '@/shared/lib/analyticsFormat'
import { ChangePill, DashboardCard } from '@/shared/ui'
import type { OverviewPlatformRow } from '../api'
import { PLATFORM_META } from '../model/platforms'
import {
  availablePlatforms,
  PlatformIcon,
  useSocialAccountCounts,
} from '@/features/social-accounts'
import { useActiveBrand } from '@/shared/scope'

const SHARES = ['posts', 'views', 'engagements'] as const

/**
 * What each platform takes (its share of posts) against what it brings (its share of views and
 * engagements), and what one post earns there: where the next post is best spent.
 */
export function PlatformMixCard({
  platforms,
  compare,
  period,
  className,
}: {
  platforms: OverviewPlatformRow[]
  compare: boolean
  /** The filters to open a platform screen on the same period. */
  period: Record<string, string>
  className?: string
}) {
  const { t } = useTranslation('overview')
  const { brandId } = useActiveBrand()
  const offered = availablePlatforms(useSocialAccountCounts(brandId).data)
  return (
    <DashboardCard
      className={className}
      title={t('mix.title')}
      description={t('mix.description')}
      hint={t('kpiHints.engagementRate')}
    >
      <div className="grid gap-4">
        {platforms
          // Instagram is not offered to connect until it is open to the Workspace.
          .filter((row) => row.accounts > 0 || offered.includes(row.platform))
          .map((row) => (
            <PlatformMixRow key={row.platform} row={row} compare={compare} period={period} />
          ))}
      </div>
    </DashboardCard>
  )
}

function PlatformMixRow({
  row,
  compare,
  period,
}: {
  row: OverviewPlatformRow
  compare: boolean
  period: Record<string, string>
}) {
  const { t, i18n } = useTranslation('overview')
  const locale = i18n.resolvedLanguage as AppLocale
  const meta = PLATFORM_META[row.platform]
  const connected = row.accounts > 0
  const link = `${meta.path}?${new URLSearchParams(period)}`

  return (
    <article className="grid gap-4 rounded-lg border border-border-subtle p-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <PlatformIcon platform={row.platform} className="text-icon-lg" />
          <div className="min-w-0">
            <h3 className="text-label-md text-text-primary">
              {t(`platformNames.${row.platform}`)}
            </h3>
            <p className="text-caption text-text-tertiary">
              {connected ? t('mix.connected', { count: row.accounts }) : t('mix.notConnected')}
            </p>
          </div>
        </div>
        <Link
          to={connected ? link : meta.path}
          className="rounded-sm text-label-md text-link outline-none hover:text-link-hover focus-visible:focus-ring"
        >
          {connected ? t('mix.viewDetails') : t('mix.connect')}
        </Link>
      </header>
      {connected ? (
        <>
          <div className="grid gap-2">
            {SHARES.map((key) => (
              <div
                key={key}
                className="grid grid-cols-[6.5rem_minmax(0,1fr)_3.5rem] items-center gap-3"
              >
                <span className="text-caption text-text-tertiary">{t(`mix.${key}`)}</span>
                <span
                  aria-hidden
                  className="block h-2 overflow-hidden rounded-pill bg-bg-surface-muted"
                >
                  <span
                    className={`block h-full rounded-pill ${meta.bgClassName}`}
                    style={{ width: `${row.share[key]}%` }}
                  />
                </span>
                <span className="text-end text-label-sm tabular-nums text-text-primary">
                  {formatPercent(row.share[key], locale, 1)}
                </span>
              </div>
            ))}
          </div>
          <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3 lg:grid-cols-6">
            <Stat
              label={t('mix.views')}
              value={formatCompact(row.views, locale)}
              extra={compare ? <ChangePill change={row.viewsChange} locale={locale} /> : null}
            />
            <Stat
              label={t('mix.engagements')}
              value={formatCompact(row.engagements, locale)}
              extra={compare ? <ChangePill change={row.engagementsChange} locale={locale} /> : null}
            />
            <Stat
              label={t('mix.engagementRate')}
              value={formatPercent(row.engagementRate, locale)}
            />
            <Stat label={t('mix.viewsPerPost')} value={formatAverage(row.viewsPerPost, locale)} />
            <Stat
              label={t('mix.engagementsPerPost')}
              value={formatAverage(row.engagementsPerPost, locale)}
            />
            <Stat
              label={t('mix.followers')}
              value={formatCompact(row.followers, locale)}
              extra={
                row.netFollowers ? (
                  <span
                    className={`text-caption tabular-nums ${row.netFollowers > 0 ? 'text-success-700' : 'text-error-700'}`}
                  >
                    {t('mix.netFollowers', { value: formatSigned(row.netFollowers, locale) })}
                  </span>
                ) : null
              }
            />
          </dl>
        </>
      ) : null}
    </article>
  )
}

function Stat({ label, value, extra }: { label: string; value: string; extra?: React.ReactNode }) {
  return (
    <div className="grid min-w-0 content-start gap-1">
      <dt className="text-caption text-text-tertiary">{label}</dt>
      <dd className="flex flex-wrap items-center gap-2">
        <span className="text-label-md tabular-nums text-text-primary">{value}</span>
        {extra}
      </dd>
    </div>
  )
}
