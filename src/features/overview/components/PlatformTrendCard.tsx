import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { AppLocale } from '@/shared/i18n'
import { formatCompact, formatDayMonth } from '@/shared/lib/analyticsFormat'
import { DashboardCard, StackedAreaChart, Tabs } from '@/shared/ui'
import {
  OVERVIEW_PLATFORMS,
  type OverviewPlatform,
  type OverviewPlatformSeries,
  type OverviewSummaryDto,
} from '../api'
import { PLATFORM_META } from '../model/platforms'

const METRICS = ['views', 'engagements'] as const
type Metric = (typeof METRICS)[number]

/** Every platform's value on one day; an API released before a platform sends no series for it. */
const splitAt = (series: Partial<OverviewPlatformSeries>, index: number) =>
  Object.fromEntries(
    OVERVIEW_PLATFORMS.map((platform) => [platform, series[platform]?.[index] ?? 0]),
  ) as Record<OverviewPlatform, number>

/** Each platform's part of the daily total, so a rise or fall shows where it came from. */
export function PlatformTrendCard({
  trend,
  platforms,
  compare,
  className,
}: {
  trend: OverviewSummaryDto['trend']
  platforms: OverviewPlatform[]
  compare: boolean
  className?: string
}) {
  const { t, i18n } = useTranslation('overview')
  const locale = i18n.resolvedLanguage as AppLocale
  const [metric, setMetric] = useState<Metric>('views')
  const series = trend[metric]
  const data = useMemo(
    () =>
      trend.labels.map((label, index) => ({
        label,
        ...splitAt(series, index),
        previous: series.previous[index] ?? 0,
      })),
    [series, trend.labels],
  )
  // A platform with nothing in the period would only trace the other one's edge.
  const drawn = platforms.filter((platform) => data.some((point) => point[platform]))
  const empty = data.every(
    (point) =>
      OVERVIEW_PLATFORMS.every((platform) => !point[platform]) && (!compare || !point.previous),
  )

  return (
    <DashboardCard
      className={className}
      title={t('trend.title')}
      description={t('trend.description')}
      extra={
        <Tabs
          value={metric}
          ariaLabel={t('trend.metric')}
          onChange={setMetric}
          options={METRICS.map((value) => ({ value, label: t(`trend.${value}`) }))}
        />
      }
    >
      {empty ? (
        <p className="py-12 text-center text-body-sm text-text-tertiary">{t('trend.empty')}</p>
      ) : (
        <StackedAreaChart
          data={data}
          xAxisKey="label"
          ariaLabel={`${t('trend.title')}: ${t(`trend.${metric}`)}`}
          series={drawn.map((platform) => ({
            dataKey: platform,
            label: t(`platformNames.${platform}`),
            color: PLATFORM_META[platform].color,
            swatchClassName: PLATFORM_META[platform].bgClassName,
          }))}
          previous={compare ? { dataKey: 'previous', label: t('trend.previousTotal') } : undefined}
          valueFormatter={(value) => formatCompact(value, locale)}
          labelFormatter={formatDayMonth}
        />
      )}
    </DashboardCard>
  )
}
