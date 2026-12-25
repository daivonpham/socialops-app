import { useTranslation } from 'react-i18next'
import type { AppLocale } from '@/shared/i18n'
import { formatPercent, formatSlot, WEEKDAY_KEYS } from '@/shared/lib/analyticsFormat'
import { formatNumber } from '@/shared/i18n'
import { DashboardCard, IconArrowDown, IconSparkles, IconTrendingUp, Spin } from '@/shared/ui'
import type { OverviewPlatform } from '../api'
import type { Highlight } from '../model/highlights'

const TONE = {
  positive: { icon: IconTrendingUp, className: 'bg-brand-50 text-brand-700' },
  negative: { icon: IconArrowDown, className: 'bg-accent-50 text-accent-700' },
  tip: { icon: IconSparkles, className: 'bg-info-50 text-info-700' },
} as const

/** Plain-language findings: where the Brand is heading and what to do next. */
export function HighlightsCard({
  highlights,
  loadingMore,
  className,
}: {
  highlights: Highlight[]
  /** The content findings (best time, best format) are still on their way. */
  loadingMore: boolean
  className?: string
}) {
  const { t } = useTranslation('overview')
  return (
    <DashboardCard
      className={className}
      title={t('highlights.title')}
      description={t('highlights.description')}
    >
      {highlights.length ? (
        <ul className="grid gap-3">
          {highlights.map((item, index) => (
            <HighlightRow key={`${item.key}-${index}`} item={item} />
          ))}
        </ul>
      ) : loadingMore ? null : (
        <p className="text-body-sm text-text-tertiary">{t('highlights.empty')}</p>
      )}
      {loadingMore ? (
        <p role="status" className="flex items-center gap-2 text-caption text-text-tertiary">
          <Spin size="sm" />
          {t('highlights.loadingMore')}
        </p>
      ) : null}
    </DashboardCard>
  )
}

function HighlightRow({ item }: { item: Highlight }) {
  const { t, i18n } = useTranslation('overview')
  const locale = i18n.resolvedLanguage as AppLocale
  const tone = TONE[item.tone]
  const Icon = tone.icon
  const percent = (value: string | number) => formatPercent(Number(value), locale, 1)
  const platform = (value?: string | number) =>
    value ? t(`platformNames.${value as OverviewPlatform}`) : ''
  const values: Record<string, string | number> = {
    ...item.values,
    platform: platform(item.platform),
  }
  if ('change' in item.values) values.change = percent(item.values.change!)
  if ('share' in item.values) values.share = percent(item.values.share!)
  if ('posts' in item.values) values.posts = percent(item.values.posts!)
  if ('views' in item.values) values.views = percent(item.values.views!)
  if ('rate' in item.values) values.rate = percent(item.values.rate!)
  if ('otherRate' in item.values) values.otherRate = percent(item.values.otherRate!)
  if ('other' in item.values) values.other = platform(item.values.other)
  if ('times' in item.values)
    values.times = formatNumber(Number(item.values.times), locale, { maximumFractionDigits: 1 })
  if ('count' in item.values) values.count = formatNumber(Number(item.values.count), locale)
  if (item.key === 'bestTime') {
    values.day = t(`postingTimes.longDays.${WEEKDAY_KEYS[Number(item.values.day)] ?? 'mon'}`)
    Object.assign(values, formatSlot(Number(item.values.slot)))
  }
  if (item.key === 'bestFormat')
    values.format = t(`formats.names.${String(item.values.format) as 'video'}`, {
      defaultValue: String(item.values.format),
    })

  return (
    <li className="flex items-start gap-3">
      <span
        className={`flex size-7 shrink-0 items-center justify-center rounded-lg text-icon-sm ${tone.className}`}
      >
        <Icon aria-hidden />
      </span>
      <p className="pt-1 text-body-sm text-text-primary">{t(`highlights.${item.key}`, values)}</p>
    </li>
  )
}
