import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { AppLocale } from '@/shared/i18n'
import { formatCompact, formatPercent, formatSigned } from '@/shared/lib/analyticsFormat'
import {
  IconArrowDown,
  IconArrowUp,
  IconHeart,
  IconInfo,
  IconLike,
  IconMembers,
  IconPost,
  IconView,
  Tooltip,
} from '@/shared/ui'
import type { OverviewKpi, OverviewKpiKey, OverviewPlatform, OverviewSummaryDto } from '../api'
import { PLATFORM_META } from '../model/platforms'

const KPIS: Array<{ key: OverviewKpiKey; icon: ReactNode }> = [
  { key: 'views', icon: <IconView aria-hidden /> },
  { key: 'engagements', icon: <IconLike aria-hidden /> },
  { key: 'engagementRate', icon: <IconHeart aria-hidden /> },
  { key: 'followers', icon: <IconMembers aria-hidden /> },
  { key: 'netFollowers', icon: <IconArrowUp aria-hidden /> },
  { key: 'posts', icon: <IconPost aria-hidden /> },
]

/** The Brand's headline figures, each split by platform. */
export function OverviewKpiCards({
  summary,
  platforms,
  compare,
}: {
  summary: OverviewSummaryDto
  /** Platforms with an account, in the order they are split. */
  platforms: OverviewPlatform[]
  compare: boolean
}) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-3">
      {KPIS.map((item) => (
        <KpiCard
          key={item.key}
          kpiKey={item.key}
          icon={item.icon}
          kpi={summary.kpis[item.key]}
          platforms={platforms}
          compare={compare}
        />
      ))}
    </div>
  )
}

function KpiCard({
  kpiKey,
  icon,
  kpi,
  platforms,
  compare,
}: {
  kpiKey: OverviewKpiKey
  icon: ReactNode
  kpi: OverviewKpi
  platforms: OverviewPlatform[]
  compare: boolean
}) {
  const { t, i18n } = useTranslation('overview')
  const locale = i18n.resolvedLanguage as AppLocale
  const format = (value: number): string =>
    kpiKey === 'engagementRate'
      ? formatPercent(value, locale)
      : kpiKey === 'netFollowers'
        ? formatSigned(value, locale)
        : formatCompact(value, locale)
  // A rate does not add up across platforms: each platform's own rate is shown instead of a bar.
  const additive = kpiKey !== 'engagementRate'
  const parts = platforms.map((platform) => ({ platform, value: kpi.byPlatform[platform] }))
  const total = parts.reduce((sum, part) => sum + Math.max(0, part.value), 0)
  const hint = t(`kpiHints.${kpiKey}`)

  return (
    <section className="flex min-w-0 flex-col gap-3 rounded-xl border border-border-subtle bg-bg-surface p-4 shadow-xs">
      <div className="relative flex min-w-0 items-center gap-4">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-border-subtle bg-bg-surface-subtle text-icon-sm text-text-secondary shadow-xs">
          {icon}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h3 className="text-label-sm leading-snug text-text-tertiary">{t(`kpis.${kpiKey}`)}</h3>
            <Tooltip title={hint}>
              <span className="inline-flex text-caption text-text-tertiary">
                <IconInfo aria-label={hint} />
              </span>
            </Tooltip>
          </div>
          <strong className="block truncate pr-16 text-heading-1 tabular-nums text-text-primary">
            {format(kpi.value)}
          </strong>
        </div>
        {compare ? (
          <span className="absolute bottom-0 right-0">
            <ChangeText change={kpi.change} locale={locale} />
          </span>
        ) : null}
      </div>
      {platforms.length > 1 ? (
        <div className="grid gap-2">
          {additive ? (
            <div aria-hidden className="flex h-2 overflow-hidden rounded-pill bg-bg-surface-muted">
              {total
                ? parts.map((part) => (
                    <span
                      key={part.platform}
                      className={PLATFORM_META[part.platform].bgClassName}
                      style={{ width: `${(Math.max(0, part.value) / total) * 100}%` }}
                    />
                  ))
                : null}
            </div>
          ) : null}
          <dl className="flex flex-wrap gap-x-4 gap-y-1">
            {parts.map((part) => (
              <div key={part.platform} className="flex items-center gap-2 text-caption">
                <span
                  aria-hidden
                  className={`size-2 rounded-full ${PLATFORM_META[part.platform].bgClassName}`}
                />
                <dt className="text-text-tertiary">{t(`platformNames.${part.platform}`)}</dt>
                <dd className="tabular-nums text-text-primary">{format(part.value)}</dd>
              </div>
            ))}
          </dl>
        </div>
      ) : null}
    </section>
  )
}

/** The change against the previous period, as on a platform's statistics screen. */
function ChangeText({ change, locale }: { change: number | null; locale: AppLocale }) {
  if (change === null) return <span className="text-label-sm text-text-tertiary">—</span>
  const positive = change >= 0
  return (
    <span
      className={`flex items-center gap-1 text-label-sm ${positive ? 'text-success-700' : 'text-error-700'}`}
    >
      {positive ? <IconArrowUp aria-hidden /> : <IconArrowDown aria-hidden />}
      <span className="tabular-nums">
        {new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(Math.abs(change))}%
      </span>
    </span>
  )
}
