import { useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { formatDate, formatNumber, type AppLocale } from '@/shared/i18n'
import {
  WEEKDAY_KEYS as DAYS,
  formatCompact,
  formatDayMonth,
  formatPercent,
  formatSigned,
  formatSlot,
} from '@/shared/lib/analyticsFormat'
import {
  AreaTrendChart,
  Avatar,
  CHART_TONE_CLASS,
  ChangePill,
  DashboardCard,
  DataTable,
  DivergingBarChart,
  DonutChart,
  IconClock,
  InstagramLogo,
  Progress,
  Sparkline,
  Tabs,
  Tooltip,
  type ChartTone,
  type DataTableColumn,
} from '@/shared/ui'
import type {
  InstagramAccountDto,
  InstagramDashboardDto,
  InstagramDashboardPostDto,
} from '../../api'
import { instagramMediaDetailPath } from '../../config/instagram.routes'
import { orDash, sumKnown } from '../../model/format'
import { HEALTH_TONE } from '../../model/health'
import { InstagramThumbnail } from '../InstagramThumbnail'

type Dashboard = InstagramDashboardDto

const TREND_METRICS = ['views', 'viewers', 'interactions'] as const
type TrendMetric = (typeof TREND_METRICS)[number]

/** `2026-10-09` moved by `days` days, as a `YYYY-MM-DD` key. */
function shiftDay(day: string, days: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10)
}

/** The day with the highest known figure. */
function peakDay(values: ReadonlyArray<number | null>): number {
  return values.reduce<number>(
    (best, value, index) => ((value ?? 0) > (values[best] ?? 0) ? index : best),
    0,
  )
}

export function InstagramTrendCard({
  dashboard,
  compare,
  className,
}: {
  dashboard: Dashboard
  compare: boolean
  className?: string
}) {
  const { t, i18n } = useTranslation('instagram')
  const locale = i18n.resolvedLanguage as AppLocale
  const [metric, setMetric] = useState<TrendMetric>('views')
  const series = dashboard.trend[metric]
  const labels = dashboard.trend.labels
  const total = sumKnown(series.current)
  const knownDays = series.current.filter((value) => value !== null).length
  const peakIndex = peakDay(series.current)
  const metricLabel = t(`metrics.${metric}`)
  const range = (from?: string, to?: string) =>
    from && to ? ` · ${formatDayMonth(from)} – ${formatDayMonth(to)}` : ''
  const previousLabels = labels.map((label) => shiftDay(label, -labels.length))

  return (
    <DashboardCard
      className={className}
      title={t('dashboard.trend.title')}
      description={t('dashboard.trend.description')}
      extra={
        <Tabs
          className="app-scrollbar -mx-1 max-w-[calc(100%+0.5rem)] overflow-x-auto px-1 py-px"
          value={metric}
          ariaLabel={t('dashboard.trend.metric')}
          onChange={setMetric}
          options={TREND_METRICS.map((value) => ({
            value,
            label: t(`metrics.${value}`),
          }))}
        />
      }
    >
      <dl className="flex flex-wrap gap-x-8 gap-y-4 sm:gap-x-10">
        <div className="grid gap-1">
          <dt className="text-caption text-text-tertiary">
            {t('dashboard.trend.total', { metric: metricLabel.toLowerCase() })}
          </dt>
          <dd className="flex items-center gap-2">
            <span className="text-heading-1 tabular-nums text-text-primary">
              {orDash(total, (value) => formatCompact(value, locale))}
            </span>
            {compare ? <ChangePill change={dashboard.kpis[metric].change} locale={locale} /> : null}
          </dd>
        </div>
        <div className="grid gap-1 sm:border-s sm:border-border-subtle sm:ps-5">
          <dt className="text-caption text-text-tertiary">{t('dashboard.trend.average')}</dt>
          <dd className="text-heading-3 tabular-nums text-text-primary">
            {orDash(total, (value) => formatCompact(value / Math.max(knownDays, 1), locale))}
          </dd>
        </div>
        <div className="grid gap-1 sm:border-s sm:border-border-subtle sm:ps-5">
          <dt className="text-caption text-text-tertiary">{t('dashboard.trend.peak')}</dt>
          <dd className="text-heading-3 tabular-nums text-text-primary">
            {labels[peakIndex] && total
              ? `${formatDayMonth(labels[peakIndex])} · ${formatCompact(series.current[peakIndex] ?? 0, locale)}`
              : '—'}
          </dd>
        </div>
      </dl>
      <AreaTrendChart
        ariaLabel={t('dashboard.trend.title')}
        data={labels.map((label, index) => ({
          label,
          current: series.current[index] ?? null,
          previous: series.previous[index] ?? null,
        }))}
        currentLabel={`${t('dashboard.currentPeriod')}${range(labels[0], labels.at(-1))}`}
        previousLabel={
          compare
            ? `${t('dashboard.previousPeriod')}${range(previousLabels[0], previousLabels.at(-1))}`
            : undefined
        }
        valueFormatter={(value) => formatCompact(value, locale)}
        labelFormatter={formatDayMonth}
      />
    </DashboardCard>
  )
}

const PARTS = [
  { key: 'likes', tone: 'primary' },
  { key: 'comments', tone: 'primarySoft' },
  { key: 'saves', tone: 'accent' },
  { key: 'shares', tone: 'info' },
] as const satisfies ReadonlyArray<{ key: string; tone: ChartTone }>

export function InstagramInteractionMixCard({
  interactions,
  className,
}: {
  interactions: Dashboard['interactions']
  className?: string
}) {
  const { t, i18n } = useTranslation('instagram')
  const locale = i18n.resolvedLanguage as AppLocale
  const total = sumKnown(PARTS.map((part) => interactions[part.key]))
  const share = (value: number) =>
    total ? `${formatNumber(Math.round((value / total) * 100), locale)}%` : '0%'

  return (
    <DashboardCard
      className={className}
      title={t('dashboard.interactions.title')}
      description={t('dashboard.interactions.description')}
    >
      <DonutChart
        ariaLabel={t('dashboard.interactions.title')}
        data={PARTS.map((part) => ({
          key: part.key,
          label: t(`dashboard.interactions.${part.key}`),
          value: interactions[part.key] ?? 0,
          tone: part.tone,
        }))}
        valueFormatter={(value, percent) =>
          `${formatNumber(value, locale)} · ${formatNumber(Math.round(percent), locale)}%`
        }
        center={
          <>
            <span className="text-heading-1 tabular-nums text-text-primary">
              {orDash(total, (value) => formatCompact(value, locale))}
            </span>
            <span className="text-caption text-text-tertiary">
              {t('dashboard.interactions.total')}
            </span>
          </>
        }
      />
      <ul className="grid grid-cols-2 gap-2">
        {PARTS.map((part) => (
          <li key={part.key} className="rounded-lg border border-border-subtle px-3 py-2">
            <span className="flex items-center gap-2 text-caption text-text-tertiary">
              <span aria-hidden className={`size-2 rounded-full ${CHART_TONE_CLASS[part.tone]}`} />
              {t(`dashboard.interactions.${part.key}`)}
            </span>
            <span className="mt-1 flex items-baseline justify-between gap-2">
              <span className="text-label-md tabular-nums text-text-primary">
                {orDash(interactions[part.key], (value) => formatCompact(value, locale))}
              </span>
              <span className="text-caption tabular-nums text-text-tertiary">
                {orDash(interactions[part.key], share)}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </DashboardCard>
  )
}

export function InstagramFollowerGrowthCard({
  dashboard,
  className,
}: {
  dashboard: Dashboard
  className?: string
}) {
  const { t, i18n } = useTranslation('instagram')
  const locale = i18n.resolvedLanguage as AppLocale
  const { labels } = dashboard.trend
  const { followers, netFollowers } = dashboard.kpis
  const days = netFollowers.series
  const known = days.filter((value) => value !== null)
  const range = labels.length
    ? `${formatDayMonth(labels[0]!)} – ${formatDayMonth(labels.at(-1)!)}`
    : ''
  const signed = (value: number) => formatSigned(value, locale)
  const tiles = [
    {
      key: 'gained',
      value: known.length ? signed(Math.max(0, ...known)) : '—',
      className: 'bg-brand-50 text-brand-700',
    },
    {
      key: 'lost',
      value: known.length ? signed(Math.min(0, ...known)) : '—',
      className: 'bg-accent-50 text-accent-700',
    },
    {
      key: 'net',
      value: orDash(netFollowers.value, signed),
      className: 'bg-bg-surface-muted text-text-primary',
    },
  ] as const

  return (
    <DashboardCard
      className={className}
      title={t('dashboard.followers.title')}
      description={t('dashboard.followers.description', { range })}
      extra={
        <span className="rounded-pill bg-brand-50 px-3 py-1 text-caption font-semibold text-brand-700">
          {t('dashboard.followers.total', {
            value: orDash(followers.value, (value) => formatCompact(value, locale)),
          })}
        </span>
      }
    >
      <dl className="grid grid-cols-3 gap-3">
        {tiles.map((tile) => (
          <div key={tile.key} className={`grid gap-1 rounded-lg px-3 py-2 ${tile.className}`}>
            <dt className="text-caption opacity-80">{t(`dashboard.followers.${tile.key}`)}</dt>
            <dd className="text-heading-3 tabular-nums">{tile.value}</dd>
          </div>
        ))}
      </dl>
      {known.length ? (
        <DivergingBarChart
          ariaLabel={t('dashboard.followers.title')}
          data={labels.map((label, index) => {
            const net = days[index] ?? 0
            return { label, positive: Math.max(0, net), negative: Math.max(0, -net) }
          })}
          positiveLabel={t('dashboard.followers.gains')}
          negativeLabel={t('dashboard.followers.losses')}
          valueFormatter={(value) => formatCompact(value, locale)}
          labelFormatter={formatDayMonth}
        />
      ) : (
        <p className="text-body-sm text-text-tertiary">{t('dashboard.followers.empty')}</p>
      )}
    </DashboardCard>
  )
}

const SLOTS = Array.from({ length: 12 }, (_, slot) => slot)
/** Five intensity steps, faint to strong primary green; the first also fills empty slots. */
const LEVELS = ['bg-brand-50', 'bg-brand-100', 'bg-brand-300', 'bg-brand-500', 'bg-brand-700']

export function InstagramPostingTimesCard({
  postingTimes,
  className,
}: {
  postingTimes: Dashboard['postingTimes']
  className?: string
}) {
  const { t, i18n } = useTranslation('instagram')
  const locale = i18n.resolvedLanguage as AppLocale
  const cells = new Map(postingTimes.cells.map((cell) => [`${cell.day}:${cell.slot}`, cell]))
  const maxRate = Math.max(...postingTimes.cells.map((cell) => cell.engagementRate ?? 0), 0)
  const level = (rate: number) =>
    LEVELS[maxRate ? Math.max(1, Math.round((rate / maxRate) * (LEVELS.length - 1))) : 1]
  const best = postingTimes.best
  const bestSlot = best ? formatSlot(best.slot) : null

  return (
    <DashboardCard
      className={className}
      title={t('dashboard.postingTimes.title')}
      hint={t('dashboard.engagementRateFormula')}
      description={t('dashboard.postingTimes.description')}
      extra={
        best && bestSlot ? (
          <span className="inline-flex items-center gap-2 rounded-pill bg-action-primary px-4 py-2 text-label-md text-text-inverse">
            <IconClock aria-hidden />
            {t('dashboard.postingTimes.best', {
              day: t(`dashboard.postingTimes.longDays.${DAYS[best.day] ?? 'mon'}`),
              ...bestSlot,
            })}
          </span>
        ) : undefined
      }
    >
      {!best ? (
        <p className="text-body-sm text-text-tertiary">{t('dashboard.postingTimes.noData')}</p>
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
                {t(`dashboard.postingTimes.days.${dayKey}`)}
              </span>
              {SLOTS.map((slot) => {
                const cell = cells.get(`${day}:${slot}`)
                const isBest = best?.day === day && best.slot === slot
                const box = (
                  <span
                    className={`block h-10 rounded-lg ${cell?.engagementRate ? level(cell.engagementRate) : LEVELS[0]} ${isBest ? 'ring-2 ring-action-primary ring-offset-2' : cell?.posts === 1 ? 'opacity-50' : ''}`}
                  />
                )
                return cell ? (
                  <Tooltip
                    key={slot}
                    title={t('dashboard.postingTimes.cell', {
                      day: t(`dashboard.postingTimes.longDays.${dayKey}`),
                      ...formatSlot(slot),
                      posts: cell.posts,
                      rate: orDash(cell.engagementRate, (value) => formatPercent(value, locale)),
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
      <div aria-hidden className="flex items-center gap-2 text-caption text-text-tertiary">
        {t('dashboard.postingTimes.less')}
        {LEVELS.map((className) => (
          <span key={className} className={`h-3 w-6 rounded-sm ${className}`} />
        ))}
        {t('dashboard.postingTimes.more')}
        <span className="ms-3">{t('dashboard.postingTimes.singlePost')}</span>
      </div>
    </DashboardCard>
  )
}

export function InstagramFormatsCard({
  formats,
  className,
}: {
  formats: Dashboard['formats']
  className?: string
}) {
  const { t, i18n } = useTranslation('instagram')
  const locale = i18n.resolvedLanguage as AppLocale
  const shown = formats
    .filter((item) => item.posts > 0)
    .sort((left, right) => (right.engagementRate ?? -1) - (left.engagementRate ?? -1))
  const maxRate = shown[0]?.engagementRate ?? 0
  const posts = formats.reduce((sum, item) => sum + item.posts, 0)

  return (
    <DashboardCard
      className={className}
      title={t('dashboard.formats.title')}
      hint={t('dashboard.engagementRateFormula')}
      description={t('dashboard.formats.description', { count: posts })}
    >
      {shown.length ? (
        <ul className="grid gap-4">
          {shown.map((item, index) => (
            <li key={item.productType} className="grid gap-2">
              <span className="flex items-baseline justify-between gap-3">
                <span className="min-w-0 truncate text-body-sm">
                  <strong className="font-semibold text-text-primary">
                    {t(`types.${item.productType}`)}
                  </strong>{' '}
                  <span className="text-caption text-text-tertiary">
                    {t('dashboard.formats.summary', {
                      count: item.posts,
                      value: orDash(item.averageViews, (value) => formatCompact(value, locale)),
                    })}
                  </span>
                </span>
                <span className="shrink-0 text-label-md tabular-nums text-text-primary">
                  {orDash(item.engagementRate, (value) => formatPercent(value, locale, 1))}
                </span>
              </span>
              <Progress
                percent={maxRate ? ((item.engagementRate ?? 0) / maxRate) * 100 : 0}
                tone={index === 0 ? 'primary' : 'soft'}
                ariaLabel={t(`types.${item.productType}`)}
              />
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-body-sm text-text-tertiary">{t('dashboard.formats.empty')}</p>
      )}
    </DashboardCard>
  )
}

type AccountRow = Dashboard['accounts'][number] & { account?: InstagramAccountDto }
const SPARK_TONES: ChartTone[] = ['primary', 'accent', 'info']

export function InstagramAccountPerformanceCard({
  rows,
  accounts,
  compare,
  onSelectAccount,
}: {
  rows: Dashboard['accounts']
  /** Connected accounts, for their health. */
  accounts: InstagramAccountDto[]
  compare: boolean
  onSelectAccount: (accountId: string) => void
}) {
  const { t, i18n } = useTranslation('instagram')
  const locale = i18n.resolvedLanguage as AppLocale
  const data = useMemo<AccountRow[]>(() => {
    const byId = new Map(accounts.map((account) => [account.id, account]))
    return rows.map((row) => ({ ...row, account: byId.get(row.accountId) }))
  }, [accounts, rows])

  const columns = useMemo<DataTableColumn<AccountRow>[]>(() => {
    const compact = (value: number | null) => orDash(value, (known) => formatCompact(known, locale))
    const number = (
      key:
        | 'followers'
        | 'netFollowers'
        | 'views'
        | 'viewers'
        | 'interactions'
        | 'engagementRate'
        | 'posts',
      format: (row: AccountRow) => string,
      extra?: (row: AccountRow) => ReactNode,
    ): DataTableColumn<AccountRow> => ({
      key,
      dataIndex: key,
      title: t(`dashboard.accounts.${key}`),
      width: 'compact',
      align: 'end',
      render: (_, row) => (
        <span className="inline-grid justify-items-end gap-1">
          <span className="text-body-sm tabular-nums text-text-primary">{format(row)}</span>
          {extra?.(row)}
        </span>
      ),
    })
    return [
      {
        key: 'account',
        dataIndex: 'name',
        title: t('dashboard.accounts.account'),
        width: 'wide',
        render: (_, row) => {
          const health = row.account?.health ?? 'connected'
          return (
            <span className="flex min-w-0 items-center gap-3">
              <Avatar name={row.name} src={row.avatarUrl} size="sm" />
              <span className="grid min-w-0 gap-[2px]">
                <span className="truncate text-label-md text-text-primary">{row.name}</span>
                <span
                  className={`flex items-center gap-1 text-caption ${HEALTH_TONE[health] === 'success' ? 'text-brand-700' : 'text-accent-700'}`}
                >
                  <span aria-hidden className="size-[6px] rounded-full bg-current" />
                  {health === 'token_expiring' && row.account?.reconnectBy
                    ? t('health.token_expiring', {
                        date: formatDate(row.account.reconnectBy, locale),
                      })
                    : t(`health.${health === 'token_expiring' ? 'reconnect_required' : health}`)}
                </span>
              </span>
            </span>
          )
        },
      },
      number('followers', (row) => compact(row.followers)),
      number('netFollowers', (row) =>
        orDash(row.netFollowers, (value) => formatSigned(value, locale)),
      ),
      number(
        'views',
        (row) => compact(row.views),
        compare ? (row) => <ChangePill change={row.viewsChange} locale={locale} /> : undefined,
      ),
      number('viewers', (row) => compact(row.viewers)),
      number('interactions', (row) => compact(row.interactions)),
      number('engagementRate', (row) =>
        orDash(row.engagementRate, (value) => formatPercent(value, locale)),
      ),
      number('posts', (row) => compact(row.posts)),
      {
        key: 'trend',
        title: t('dashboard.accounts.trend'),
        width: 'default',
        render: (_, row) => (
          <Sparkline
            values={row.viewsSeries.map((value) => value ?? 0)}
            tone={SPARK_TONES[data.indexOf(row) % SPARK_TONES.length]}
            className="h-8 w-32"
          />
        ),
      },
    ]
  }, [compare, data, locale, t])

  return (
    <DashboardCard
      title={t('dashboard.accounts.title')}
      hint={t('dashboard.engagementRateFormula')}
      description={t('dashboard.accounts.description')}
    >
      <div className="-mx-5 -mb-5">
        <DataTable
          data={data}
          columns={columns}
          getRowId={(row) => row.accountId}
          ariaLabel={t('dashboard.accounts.title')}
          onRowClick={(row) => onSelectAccount(row.accountId)}
        />
      </div>
    </DashboardCard>
  )
}

const SORTS = ['views', 'interactions', 'engagementRate'] as const
type Sort = (typeof SORTS)[number]

export function InstagramTopPostsCard({
  topPosts,
  className,
}: {
  topPosts: Dashboard['topPosts']
  className?: string
}) {
  const { t } = useTranslation('instagram')
  const [sort, setSort] = useState<Sort>('views')
  const posts = topPosts[sort]

  return (
    <DashboardCard
      className={className}
      title={t('dashboard.topPosts.title')}
      hint={t('dashboard.engagementRateFormula')}
      description={t('dashboard.topPosts.description')}
      extra={
        <Tabs
          value={sort}
          ariaLabel={t('dashboard.topPosts.sortBy')}
          onChange={setSort}
          options={SORTS.map((value) => ({ value, label: t(`dashboard.topPosts.${value}`) }))}
        />
      }
    >
      {posts.length ? (
        <ol className="grid gap-3">
          {posts.map((post, index) => (
            <TopPostRow key={post.id} post={post} rank={index + 1} />
          ))}
        </ol>
      ) : (
        <p className="text-body-sm text-text-tertiary">{t('dashboard.topPosts.empty')}</p>
      )}
    </DashboardCard>
  )
}

function TopPostRow({ post, rank }: { post: InstagramDashboardPostDto; rank: number }) {
  const { t, i18n } = useTranslation('instagram')
  const locale = i18n.resolvedLanguage as AppLocale
  const compact = (value: number) => formatCompact(value, locale)
  const stats = [
    { key: 'views', value: orDash(post.views, compact) },
    { key: 'viewers', value: orDash(post.viewers, compact) },
    { key: 'interactions', value: orDash(post.interactions, compact) },
    {
      key: 'engagementRate',
      value: orDash(post.engagementRate, (value) => formatPercent(value, locale, 1)),
      strong: true,
    },
  ] as const

  return (
    <li>
      <Link
        to={instagramMediaDetailPath(post.id)}
        title={t('dashboard.topPosts.open')}
        className="flex items-center gap-3 rounded-lg border border-border-subtle px-3 py-2 transition-colors duration-fast hover:bg-bg-surface-subtle focus-visible:focus-ring"
      >
        <span className="w-4 shrink-0 text-center text-label-md text-text-tertiary">{rank}</span>
        <InstagramThumbnail url={post.thumbnailUrl} productType={post.productType} />
        <span className="grid min-w-0 flex-1 gap-1">
          <span className="truncate text-label-md text-text-primary">
            {post.caption || t('dashboard.topPosts.noCaption')}
          </span>
          <span className="flex min-w-0 items-center gap-2 text-caption text-text-tertiary">
            <InstagramLogo aria-hidden className="shrink-0" />
            <span className="truncate">
              {t(`types.${post.productType}`)} · {post.accountName} ·{' '}
              {formatDate(post.createdAt, locale)}
            </span>
          </span>
        </span>
        <dl className="hidden shrink-0 grid-cols-4 gap-4 md:grid">
          {stats.map((stat) => (
            <div key={stat.key} className="grid w-16 justify-items-end gap-[2px]">
              <dt className="text-caption text-text-tertiary">
                {t(`dashboard.topPosts.${stat.key}`)}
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
