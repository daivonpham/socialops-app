import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { formatDate, type AppLocale } from '@/shared/i18n'
import { formatCompact, formatPercent } from '@/shared/lib/analyticsFormat'
import { DashboardCard, IconImage, IconPost, IconReel, IconVideo, Image, Tabs } from '@/shared/ui'
import type { OverviewContentItem, OverviewDetailsDto } from '../api'
import { contentPath } from '../model/platforms'
import { PlatformIcon } from '@/features/social-accounts'

/** Below this, one reaction moves the rate too much to rank by it (as the API). */
const MIN_RATE_VIEWS = 100

const SORTS = ['engagementRate', 'views', 'engagements'] as const
type Sort = (typeof SORTS)[number]

const FORMAT_ICON: Record<string, typeof IconPost> = {
  reel: IconReel,
  video: IconVideo,
  photo: IconImage,
  carousel: IconImage,
}

/** The Brand's best content of the period, whatever platform it went out on. */
export function TopContentCard({
  topContent,
  className,
}: {
  topContent: OverviewDetailsDto['topContent']
  className?: string
}) {
  const { t } = useTranslation('overview')
  const [sort, setSort] = useState<Sort>('engagementRate')
  const items = topContent[sort]
  // The API ranks every post by rate when none reached the minimum.
  const rateDescription = topContent.engagementRate.some((item) => item.views < MIN_RATE_VIEWS)
    ? t('topContent.rateDescriptionAll')
    : t('topContent.rateDescription')

  return (
    <DashboardCard
      className={className}
      title={t('topContent.title')}
      description={sort === 'engagementRate' ? rateDescription : t('topContent.description')}
      hint={t('kpiHints.engagementRate')}
      extra={
        <Tabs
          value={sort}
          ariaLabel={t('topContent.sortBy')}
          onChange={setSort}
          options={SORTS.map((value) => ({ value, label: t(`topContent.${value}`) }))}
        />
      }
    >
      {items.length ? (
        <ol className="grid gap-3">
          {items.map((item, index) => (
            <ContentRow key={`${item.platform}:${item.id}`} item={item} rank={index + 1} />
          ))}
        </ol>
      ) : (
        <p className="text-body-sm text-text-tertiary">{t('topContent.empty')}</p>
      )}
    </DashboardCard>
  )
}

function ContentRow({ item, rank }: { item: OverviewContentItem; rank: number }) {
  const { t, i18n } = useTranslation('overview')
  const locale = i18n.resolvedLanguage as AppLocale
  const Icon = FORMAT_ICON[item.format] ?? IconPost
  const stats = [
    { key: 'views', value: formatCompact(item.views, locale) },
    { key: 'engagements', value: formatCompact(item.engagements, locale) },
    { key: 'engagementRate', value: formatPercent(item.engagementRate, locale, 1), strong: true },
  ] as const

  return (
    <li>
      <Link
        to={contentPath(item)}
        title={t('topContent.open')}
        className="flex items-center gap-3 rounded-lg border border-border-subtle px-3 py-2 transition-colors duration-fast hover:bg-bg-surface-subtle focus-visible:focus-ring"
      >
        <span className="w-4 shrink-0 text-center text-label-md text-text-tertiary">{rank}</span>
        <span className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-brand-50 text-icon-md text-brand-700">
          {item.thumbnailUrl ? (
            <Image
              src={item.thumbnailUrl}
              alt=""
              preview={false}
              wrapperClassName="size-full"
              className="size-full object-cover"
            />
          ) : (
            <Icon aria-hidden />
          )}
        </span>
        <span className="grid min-w-0 flex-1 gap-1">
          <span className="truncate text-label-md text-text-primary">
            {item.text || t('topContent.noText')}
          </span>
          <span className="flex min-w-0 items-center gap-2 text-caption text-text-tertiary">
            <PlatformIcon platform={item.platform} label={t(`platformNames.${item.platform}`)} />
            <span className="shrink-0 rounded-sm bg-brand-50 px-[6px] text-brand-700">
              {t(`formats.names.${item.format as 'video'}`, { defaultValue: item.format })}
            </span>
            <span className="truncate">
              {item.accountName} · {formatDate(item.createdAt, locale)}
            </span>
          </span>
        </span>
        <dl className="hidden shrink-0 grid-cols-[repeat(3,auto)] gap-5 md:grid">
          {stats.map((stat) => (
            <div key={stat.key} className="grid min-w-16 justify-items-end gap-[2px]">
              <dt className="whitespace-nowrap text-caption text-text-tertiary">
                {t(`topContent.${stat.key}`)}
              </dt>
              <dd
                className={`text-label-md tabular-nums ${'strong' in stat ? 'text-brand-700' : 'text-text-primary'}`}
              >
                {stat.value}
              </dd>
            </div>
          ))}
        </dl>
      </Link>
    </li>
  )
}
