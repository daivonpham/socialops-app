import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import {
  InstagramDeleteNotice,
  InstagramPostPreview,
  type PlanningPostType,
} from '@/features/planning'
import { isApiErrorCode } from '@/shared/api/errors'
import { useApiErrorMessage } from '@/shared/hooks'
import { formatDateTime, formatNumber, type AppLocale } from '@/shared/i18n'
import { formatCompact, formatDayMonth, formatPercent } from '@/shared/lib/analyticsFormat'
import { useActiveBrand } from '@/shared/scope'
import {
  Button,
  type ChartTone,
  DashboardCard,
  DonutChart,
  EmptyState,
  IconArrowLeft,
  IconDelete,
  IconHeart,
  IconLike,
  IconMembers,
  IconOpen,
  IconView,
  LineChart,
  NoticeAlert,
  SectionError,
  Spin,
  Tooltip,
} from '@/shared/ui'
import {
  useInstagramMediaDetail,
  type InstagramMediaDetailDto,
  type InstagramMediaItemDto,
  type InstagramProductType,
} from '../api'
import { INSTAGRAM_ROUTES } from '../config/instagram.routes'
import { orDash } from '../model/format'

const POST_TYPE: Record<InstagramProductType, PlanningPostType> = {
  FEED: 'instagram_feed',
  REELS: 'instagram_reel',
  STORY: 'instagram_story',
}

/** The synced photos and videos, in the shape the composer preview draws. */
function previewMedia(media: InstagramMediaItemDto) {
  const items = media.children.length
    ? media.children.map((child) => ({
        type: child.type,
        url: child.url,
        thumbnailUrl: child.thumbnailUrl,
      }))
    : [{ type: media.mediaType, url: media.mediaUrl, thumbnailUrl: media.thumbnailUrl }]
  return items.flatMap((item, index) => {
    // Meta leaves out the file of some videos (licensed sound): the still is shown instead.
    const video = item.type === 'VIDEO' && Boolean(item.url)
    const url = video ? item.url : (item.thumbnailUrl ?? item.url)
    return url
      ? [
          {
            id: `${media.id}-${index}`,
            type: video ? ('video' as const) : ('image' as const),
            url,
            posterUrl: video ? item.thumbnailUrl : undefined,
            name: media.accountName,
          },
        ]
      : []
  })
}

/** Everything SocialOps has synced for one Instagram post, laid out like the other platforms'. */
export default function InstagramPostDetailPage() {
  const { t, i18n } = useTranslation('instagram')
  const errorMessage = useApiErrorMessage('instagram')
  const locale = i18n.resolvedLanguage as AppLocale
  const { mediaId } = useParams<{ mediaId: string }>()
  const { brandId } = useActiveBrand()
  const navigate = useNavigate()
  const location = useLocation()
  const [deleteOpen, setDeleteOpen] = useState(false)
  const detail = useInstagramMediaDetail(brandId, mediaId ?? null)
  // Back to the Posts list as it was left; opened directly, back to its default view.
  const from = (location.state as { from?: string } | null)?.from
  const goBack = () =>
    navigate(`${INSTAGRAM_ROUTES.OVERVIEW}${from ?? '?tab=posts'}`, { replace: Boolean(from) })

  const header = (
    <header className="flex items-center gap-3">
      <Button icon={<IconArrowLeft />} aria-label={t('detail.back')} onClick={goBack} />
      <h1 className="text-heading-2 font-semibold text-text-primary">{t('detail.title')}</h1>
    </header>
  )

  if (detail.isPending)
    return (
      <div className="grid gap-6">
        {header}
        <div role="status" className="flex justify-center py-24" aria-label={t('common.loading')}>
          <Spin size="lg" />
        </div>
      </div>
    )
  if (detail.isError)
    return (
      <div className="grid gap-6">
        {header}
        {isApiErrorCode(detail.error, 'RESOURCE_NOT_FOUND') ? (
          <EmptyState
            title={t('detail.notFound')}
            description={t('detail.notFoundDescription')}
            action={<Button onClick={goBack}>{t('detail.back')}</Button>}
          />
        ) : (
          <SectionError
            title={errorMessage(detail.error, t('detail.loadError'))}
            retryLabel={t('common.retry')}
            onRetry={() => void detail.refetch()}
          />
        )}
      </div>
    )

  const data = detail.data
  const { media } = data
  const count = (value: number | null) =>
    value === null ? undefined : formatCompact(value, locale)
  const storyLive = media.expiresAt && Date.parse(media.expiresAt) > Date.now()

  return (
    <div className="grid gap-6">
      {header}
      {data.removed && !media.expiresAt ? (
        <NoticeAlert
          noticeKey={`instagram-removed:${media.id}`}
          tone="warning"
          title={t('detail.removed')}
          description={t('detail.removedDescription')}
        />
      ) : null}
      {media.expiresAt ? (
        <NoticeAlert
          noticeKey={`instagram-story:${storyLive ? 'live' : 'ended'}:${media.id}`}
          tone="info"
          title={t(storyLive ? 'detail.storyLive' : 'detail.storyEnded', {
            time: formatDateTime(media.expiresAt, locale),
          })}
        />
      ) : null}
      {data.insightsSyncedAt ? null : (
        <NoticeAlert
          noticeKey={`instagram-no-insights:${media.id}`}
          tone="info"
          title={t('detail.noInsights')}
          description={t('detail.noInsightsDescription')}
        />
      )}
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)]">
        <aside className="grid gap-3 lg:sticky lg:top-6">
          <InstagramPostPreview
            fluid
            viewport="mobile"
            postType={POST_TYPE[media.productType]}
            handle={media.accountUsername}
            account={{
              id: media.accountId,
              name: media.accountName,
              avatarUrl: media.accountAvatarUrl,
              platform: 'instagram',
            }}
            caption={media.caption}
            media={previewMedia(media)}
            facts={{
              time: formatDateTime(media.createdAt, locale),
              likes: count(media.likes),
              comments: count(media.comments),
              saves: count(media.saves),
              shares: count(media.shares),
            }}
          />
          {media.permalink ? (
            <Button
              icon={<IconOpen />}
              onClick={() => window.open(media.permalink, '_blank', 'noopener,noreferrer')}
            >
              {t('detail.openOnInstagram')}
            </Button>
          ) : null}
          {data.removed || (media.expiresAt && !storyLive) ? null : (
            <Button variant="ghost" icon={<IconDelete />} onClick={() => setDeleteOpen(true)}>
              {t('detail.delete')}
            </Button>
          )}
          <InstagramDeleteNotice
            open={deleteOpen}
            accountName={media.accountUsername ? `@${media.accountUsername}` : media.accountName}
            postUrl={media.permalink}
            onClose={() => setDeleteOpen(false)}
          />
          <p className="text-center text-caption text-text-tertiary">
            {t('sync.lastSynced', { time: formatDateTime(data.lastSyncedAt, locale) })}
          </p>
        </aside>
        <div className="grid min-w-0 gap-6">
          <StatTiles data={data} />
          <OverTimeCard data={data} />
          <div className="grid items-start gap-6 xl:grid-cols-2">
            <InteractionsCard media={media} />
            <InfoCard data={data} />
          </div>
        </div>
      </div>
    </div>
  )
}

function StatTiles({ data }: { data: InstagramMediaDetailDto }) {
  const { t, i18n } = useTranslation('instagram')
  const locale = i18n.resolvedLanguage as AppLocale
  const { media, accountAverage: average } = data
  const compact = (value: number) => formatCompact(value, locale)
  const tiles = [
    { key: 'views', icon: <IconView />, value: media.views, average: average?.views },
    { key: 'viewers', icon: <IconMembers />, value: media.viewers, average: average?.viewers },
    {
      key: 'interactions',
      icon: <IconLike />,
      value: media.interactions,
      average: average?.interactions,
    },
    { key: 'engagementRate', icon: <IconHeart />, value: media.engagementRate, average: null },
  ] as const
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
      {tiles.map((tile) => (
        <div
          key={tile.key}
          className="grid content-start gap-1 rounded-xl border border-border-subtle bg-bg-surface p-4 shadow-xs"
        >
          <span className="flex items-center justify-between gap-2 text-body-sm text-text-secondary">
            {t(`detail.stats.${tile.key}`)}
            <span className="text-icon-sm text-text-tertiary">{tile.icon}</span>
          </span>
          <span className="flex items-end justify-between gap-2">
            <span className="text-heading-2 font-semibold tabular-nums text-text-primary">
              {orDash(tile.value, (value) =>
                tile.key === 'engagementRate' ? formatPercent(value, locale, 1) : compact(value),
              )}
            </span>
            {tile.value !== null && tile.average ? (
              <AverageBadge value={tile.value} average={tile.average} />
            ) : null}
          </span>
        </div>
      ))}
    </div>
  )
}

/** Against the account's average of its other posts; the comparison is in the tooltip. */
function AverageBadge({ value, average }: { value: number; average: number }) {
  const { t, i18n } = useTranslation('instagram')
  const locale = i18n.resolvedLanguage as AppLocale
  const change = ((value - average) / average) * 100
  const percent = `${change >= 0 ? '+' : '-'}${formatNumber(Math.abs(change), locale, { maximumFractionDigits: 0 })}%`
  const hint = t('detail.stats.compared', { value: formatCompact(average, locale) })
  return (
    <Tooltip title={hint}>
      <span
        tabIndex={0}
        aria-label={`${percent}, ${hint}`}
        className={`shrink-0 cursor-default rounded-pill px-2 py-[2px] text-caption font-semibold tabular-nums focus-visible:focus-ring ${change >= 0 ? 'bg-brand-50 text-brand-700' : 'bg-accent-50 text-accent-700'}`}
      >
        {percent}
      </span>
    </Tooltip>
  )
}

function OverTimeCard({ data }: { data: InstagramMediaDetailDto }) {
  const { t, i18n } = useTranslation('instagram')
  const locale = i18n.resolvedLanguage as AppLocale
  return (
    <DashboardCard
      title={t('detail.overTime.title')}
      description={t('detail.overTime.description')}
    >
      {data.series.length < 2 ? (
        <p className="text-body-sm text-text-tertiary">{t('detail.overTime.empty')}</p>
      ) : (
        <LineChart
          data={data.series.map((point) => ({
            label: formatDayMonth(point.date),
            views: point.views,
            viewers: point.viewers,
          }))}
          xAxisKey="label"
          ariaLabel={t('detail.overTime.title')}
          valueFormatter={(value) => formatNumber(value, locale)}
          series={[
            { dataKey: 'views', label: t('detail.stats.views'), tone: 'primary' },
            { dataKey: 'viewers', label: t('detail.stats.viewers'), tone: 'neutral', dashed: true },
          ]}
        />
      )}
    </DashboardCard>
  )
}

const PARTS = [
  { key: 'likes', tone: 'primary' },
  { key: 'comments', tone: 'primarySoft' },
  { key: 'saves', tone: 'accent' },
  { key: 'shares', tone: 'info' },
] as const satisfies ReadonlyArray<{ key: string; tone: ChartTone }>

function InteractionsCard({ media }: { media: InstagramMediaItemDto }) {
  const { t, i18n } = useTranslation('instagram')
  const locale = i18n.resolvedLanguage as AppLocale
  // Stories have no likes, comments or saves; only what Instagram gives is drawn.
  const parts = PARTS.filter((part) => media[part.key])
  return (
    <DashboardCard
      title={t('detail.interactions.title')}
      description={t('detail.interactions.description')}
    >
      {parts.length ? (
        <DonutChart
          ariaLabel={t('detail.interactions.title')}
          data={parts.map((part) => ({
            key: part.key,
            label: t(`dashboard.interactions.${part.key}`),
            value: media[part.key] ?? 0,
            tone: part.tone,
          }))}
          valueFormatter={(value, percent) =>
            `${formatNumber(value, locale)} · ${formatNumber(Math.round(percent), locale)}%`
          }
          center={
            <>
              <span className="text-heading-1 tabular-nums text-text-primary">
                {orDash(media.interactions, (value) => formatCompact(value, locale))}
              </span>
              <span className="text-caption text-text-tertiary">
                {t('dashboard.interactions.total')}
              </span>
            </>
          }
        />
      ) : (
        <p className="text-body-sm text-text-tertiary">{t('detail.interactions.none')}</p>
      )}
    </DashboardCard>
  )
}

/** Meta's figures only some types have, in the order shown. Watch times are in milliseconds. */
const DETAILS = [
  { key: 'ig_reels_avg_watch_time', unit: 'time' },
  { key: 'ig_reels_video_view_total_time', unit: 'time' },
  { key: 'reels_skip_rate', unit: 'percent' },
  { key: 'follows', unit: 'count' },
  { key: 'profile_visits', unit: 'count' },
  { key: 'replies', unit: 'count' },
  { key: 'navigation', unit: 'count' },
] as const

/** Milliseconds as "0:07", "12:30" or "3:05:10". */
function formatWatchTime(milliseconds: number): string {
  const total = Math.round(milliseconds / 1000)
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const seconds = String(total % 60).padStart(2, '0')
  return hours ? `${hours}:${String(minutes).padStart(2, '0')}:${seconds}` : `${minutes}:${seconds}`
}

function InfoCard({ data }: { data: InstagramMediaDetailDto }) {
  const { t, i18n } = useTranslation('instagram')
  const locale = i18n.resolvedLanguage as AppLocale
  const { media, details } = data
  const rows: Array<{ label: string; value: ReactNode }> = [
    { label: t('detail.more.type'), value: t(`types.${media.productType}`) },
    {
      label: t('detail.more.account'),
      value: media.accountUsername ? `@${media.accountUsername}` : media.accountName,
    },
    ...(media.reach === null
      ? []
      : [{ label: t('detail.more.reach'), value: formatNumber(media.reach, locale) }]),
    ...DETAILS.flatMap(({ key, unit }) => {
      const value = details[key]
      if (value === undefined) return []
      return [
        {
          label: t(`detail.more.${key}`),
          value:
            unit === 'time'
              ? formatWatchTime(value)
              : unit === 'percent'
                ? formatPercent(value, locale, 1)
                : formatNumber(value, locale),
        },
      ]
    }),
    ...(data.insightsSyncedAt
      ? [
          {
            label: t('detail.more.insights'),
            value: formatDateTime(data.insightsSyncedAt, locale),
          },
        ]
      : []),
    { label: t('detail.more.lastSynced'), value: formatDateTime(data.lastSyncedAt, locale) },
  ]
  return (
    <DashboardCard
      title={t('detail.more.title')}
      description={t('detail.postedOn', { date: formatDateTime(media.createdAt, locale) })}
    >
      <dl className="divide-y divide-border-subtle">
        {rows.map((row) => (
          <div
            key={row.label}
            className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-3 py-2 text-body-sm"
          >
            <dt className="text-text-tertiary">{row.label}</dt>
            <dd className="text-text-primary">{row.value}</dd>
          </div>
        ))}
      </dl>
    </DashboardCard>
  )
}
