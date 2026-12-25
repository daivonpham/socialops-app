import { useTranslation } from 'react-i18next'
import type { AppLocale } from '@/shared/i18n'
import { formatPercent, formatSlot, WEEKDAY_KEYS as DAYS } from '@/shared/lib/analyticsFormat'
import { DashboardCard, IconClock, Tooltip } from '@/shared/ui'
import { OVERVIEW_PLATFORMS, type OverviewDetailsDto, type OverviewPlatform } from '../api'
import { PlatformIcon } from '@/features/social-accounts'

const SLOTS = Array.from({ length: 12 }, (_, slot) => slot)
/** Five intensity steps, faint to strong primary green; the first also fills empty slots. */
const LEVELS = ['bg-brand-50', 'bg-brand-100', 'bg-brand-300', 'bg-brand-500', 'bg-brand-700']

/** When content of every platform did best, by weekday and 2-hour slot. */
export function PostingTimesCard({
  postingTimes,
  platforms,
  className,
}: {
  postingTimes: OverviewDetailsDto['postingTimes']
  platforms: OverviewPlatform[]
  className?: string
}) {
  const { t, i18n } = useTranslation('overview')
  const locale = i18n.resolvedLanguage as AppLocale
  const cells = new Map(postingTimes.cells.map((cell) => [`${cell.day}:${cell.slot}`, cell]))
  const maxRate = Math.max(...postingTimes.cells.map((cell) => cell.engagementRate), 0)
  const level = (rate: number) =>
    LEVELS[maxRate ? Math.max(1, Math.round((rate / maxRate) * (LEVELS.length - 1))) : 1]
  const best = postingTimes.best
  const slotText = (slot: { day: number; slot: number }) => ({
    day: t(`postingTimes.longDays.${DAYS[slot.day] ?? 'mon'}`),
    ...formatSlot(slot.slot),
  })
  const withBest = OVERVIEW_PLATFORMS.filter(
    (platform) => platforms.includes(platform) && postingTimes.bestByPlatform[platform],
  )
  // With one platform its best slot is the headline: no need to say it twice.
  const perPlatform = withBest.length > 1 ? withBest : []

  return (
    <DashboardCard
      className={className}
      title={t('postingTimes.title')}
      hint={t('kpiHints.engagementRate')}
      description={t('postingTimes.description')}
      extra={
        best ? (
          <span className="inline-flex items-center gap-2 rounded-pill bg-action-primary px-4 py-2 text-label-md text-text-inverse">
            <IconClock aria-hidden />
            {t('postingTimes.best', slotText(best))}
          </span>
        ) : undefined
      }
    >
      {!best ? <p className="text-body-sm text-text-tertiary">{t('postingTimes.noData')}</p> : null}
      {platforms.length > 1 && perPlatform.length ? (
        <ul className="flex flex-wrap gap-2">
          {perPlatform.map((platform) => (
            <li
              key={platform}
              className="inline-flex items-center gap-2 rounded-pill border border-border-subtle px-3 py-1 text-caption text-text-secondary"
            >
              <PlatformIcon platform={platform} />
              {t('postingTimes.bestOn', {
                platform: t(`platformNames.${platform}`),
                ...slotText(postingTimes.bestByPlatform[platform]!),
              })}
            </li>
          ))}
        </ul>
      ) : null}
      {/* The padding keeps the best slot's ring inside the scroll box, which clips overflow. */}
      <div className="-m-1 overflow-x-auto p-1">
        <div className="grid min-w-[480px] grid-cols-[2.5rem_repeat(12,minmax(0,1fr))] gap-2">
          <span />
          {SLOTS.map((slot) => (
            <span key={slot} className="text-center text-caption text-text-tertiary">
              {formatSlot(slot).from.replace(/^0(?=\d)/, '')}
            </span>
          ))}
          {DAYS.map((dayKey, day) => (
            <div key={dayKey} className="contents">
              <span className="self-center text-label-md text-text-secondary">
                {t(`postingTimes.days.${dayKey}`)}
              </span>
              {SLOTS.map((slot) => {
                const cell = cells.get(`${day}:${slot}`)
                const isBest = best?.day === day && best.slot === slot
                const box = (
                  <span
                    className={`block h-10 rounded-lg ${cell ? level(cell.engagementRate) : LEVELS[0]} ${isBest ? 'ring-2 ring-action-primary ring-offset-2' : cell?.posts === 1 ? 'opacity-50' : ''}`}
                  />
                )
                return cell ? (
                  <Tooltip
                    key={slot}
                    title={t('postingTimes.cell', {
                      ...slotText({ day, slot }),
                      posts: cell.posts,
                      rate: formatPercent(cell.engagementRate, locale),
                    })}
                  >
                    {box}
                  </Tooltip>
                ) : (
                  <span key={slot}>{box}</span>
                )
              })}
            </div>
          ))}
        </div>
      </div>
      <div
        aria-hidden
        className="flex flex-wrap items-center gap-2 text-caption text-text-tertiary"
      >
        {t('postingTimes.less')}
        {LEVELS.map((className) => (
          <span key={className} className={`h-3 w-6 rounded-sm ${className}`} />
        ))}
        {t('postingTimes.more')}
        <span className="ms-3">{t('postingTimes.singlePost')}</span>
      </div>
    </DashboardCard>
  )
}
