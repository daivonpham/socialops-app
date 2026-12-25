import { useMemo, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { FacebookFilters, type DateRange } from '@/features/facebook'
import { usePlanningSummary } from '@/features/planning'
import {
  availablePlatforms,
  totalAccounts,
  useSocialAccountCounts,
  type Platform,
} from '@/features/social-accounts'
import { useApiErrorMessage, useUrlFilters } from '@/shared/hooks'
import { formatDate, type AppLocale } from '@/shared/i18n'
import { hasPermission, PERMISSIONS, usePermissions } from '@/shared/permissions'
import { useActiveBrand } from '@/shared/scope'
import {
  Alert,
  Button,
  DashboardCard,
  EmptyState,
  NoticeAlert,
  SectionError,
  SectionSkeleton,
  Spin,
} from '@/shared/ui'
import {
  OVERVIEW_PLATFORMS,
  useOverviewDetails,
  useOverviewSummary,
  type OverviewQuery,
  type OverviewSummaryDto,
} from '../api'
import { AccountsCard } from '../components/AccountsCard'
import { ConnectionsCard, connectionNeedsAttention } from '../components/ConnectionsCard'
import { FormatsCard } from '../components/FormatsCard'
import { HighlightsCard } from '../components/HighlightsCard'
import { OverviewKpiCards } from '../components/OverviewKpiCards'
import { PlatformMixCard } from '../components/PlatformMixCard'
import { PlatformTrendCard } from '../components/PlatformTrendCard'
import { PostingTimesCard } from '../components/PostingTimesCard'
import { PublishingCard } from '../components/PublishingCard'
import { TopContentCard } from '../components/TopContentCard'
import { buildHighlights } from '../model/highlights'
import { PLATFORM_META } from '../model/platforms'

const DEFAULT_FILTERS = { range: '30d', since: '', until: '', compare: 'previous' }
const RANGES: DateRange[] = ['7d', '28d', '30d', '60d', '90d']

/**
 * The Brand across every platform, counted the same way. Loads in two steps: the summary (daily
 * totals: KPIs, trend, platforms, accounts, connections) first, then the content details (top
 * content, posting times, formats) once the summary is in, so the top of the screen is never
 * held up by the posts. Publishing comes from Planning, alongside the summary.
 */
export default function AllPlatformsPage() {
  const { t } = useTranslation('overview')
  const errorMessage = useApiErrorMessage('overview')
  const { brandId } = useActiveBrand()
  const { granted, isLoading: permissionsLoading } = usePermissions()
  const [filters, setFilters] = useUrlFilters(DEFAULT_FILTERS)
  const canViewAnalytics = hasPermission(granted, PERMISSIONS.ANALYTICS_VIEW.key)
  const counts = useSocialAccountCounts(brandId)
  const connectedTotal = totalAccounts(counts.data)

  const range = (RANGES.includes(filters.range as DateRange) ? filters.range : '30d') as DateRange
  const query: OverviewQuery = useMemo(
    () => ({
      range,
      since: filters.since || undefined,
      until: filters.until || undefined,
      compare: filters.compare,
    }),
    [filters.compare, filters.since, filters.until, range],
  )
  const period = useMemo(
    () => resolvePeriod(range, filters.since, filters.until),
    [filters.since, filters.until, range],
  )
  const analyticsBrandId = canViewAnalytics && connectedTotal > 0 ? brandId : null
  const summary = useOverviewSummary(analyticsBrandId, query)
  const details = useOverviewDetails(
    analyticsBrandId,
    query,
    summary.isSuccess && !summary.isPlaceholderData,
  )
  const publishing = usePlanningSummary(brandId, period)
  // The platform screens open on the same period.
  const periodParams = useMemo(
    () =>
      Object.fromEntries(
        Object.entries({ ...filters, range }).filter(
          ([key, value]) => ['range', 'since', 'until', 'compare'].includes(key) && value,
        ),
      ) as Record<string, string>,
    [filters, range],
  )

  if (!brandId)
    return (
      <div className="py-16">
        <EmptyState title={t('noBrandTitle')} description={t('noBrandDescription')} />
      </div>
    )
  if (counts.isPending || permissionsLoading) return <SectionSkeleton rows={8} />
  if (counts.isError)
    return (
      <SectionError
        title={t('loadError')}
        retryLabel={t('retry')}
        onRetry={() => void counts.refetch()}
      />
    )
  if (connectedTotal === 0) return <NoAccountsState platforms={availablePlatforms(counts.data)} />

  const compare = query.compare === 'previous'

  return (
    <div className="grid gap-6">
      <header className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
        <div className="min-w-0">
          <h1 className="text-heading-2 font-semibold text-text-primary">{t('title')}</h1>
          <p className="mt-1 text-body-sm text-text-secondary">{t('subtitle')}</p>
        </div>
        <div className="flex min-w-0 xl:shrink-0 xl:justify-end">
          <FacebookFilters
            range={range}
            since={query.since}
            until={query.until}
            compare={query.compare}
            onChange={setFilters}
          />
        </div>
      </header>

      {!canViewAnalytics ? (
        <>
          <Alert variant="soft" tone="info" title={t('analyticsDenied')} />
          <PublishingCard query={publishing} />
        </>
      ) : summary.isPending ? (
        <div role="status" aria-label={t('loading')} className="flex justify-center py-16">
          <Spin size="lg" />
        </div>
      ) : summary.isError || !summary.data ? (
        <SectionError
          title={errorMessage(summary.error, t('loadError'))}
          retryLabel={t('retry')}
          onRetry={() => void summary.refetch()}
        />
      ) : (
        <div
          className={`grid gap-6 transition-opacity duration-fast ${summary.isPlaceholderData ? 'opacity-60' : ''}`}
          aria-busy={summary.isPlaceholderData}
        >
          <Overview
            summary={summary.data}
            details={details}
            publishing={publishing}
            compare={compare}
            periodParams={periodParams}
          />
        </div>
      )}
    </div>
  )
}

function Overview({
  summary,
  details,
  publishing,
  compare,
  periodParams,
}: {
  summary: OverviewSummaryDto
  details: ReturnType<typeof useOverviewDetails>
  publishing: ReturnType<typeof usePlanningSummary>
  compare: boolean
  periodParams: Record<string, string>
}) {
  const { t, i18n } = useTranslation('overview')
  const locale = i18n.resolvedLanguage as AppLocale
  const platforms = OVERVIEW_PLATFORMS.filter((platform) =>
    summary.platforms.some((row) => row.platform === platform && row.accounts > 0),
  )
  const issues = summary.connections.filter(connectionNeedsAttention)
  // Figures exist only from the day SocialOps began syncing a platform.
  const lateData = platforms.filter((platform) => {
    const since = summary.dataSince[platform]
    return since !== null && since > summary.period.since
  })
  // One failed request: one error with one retry, in the first content card.
  const detailsFailed = details.isError && !details.data
  const highlights = useMemo(() => buildHighlights(summary, details.data), [details.data, summary])

  return (
    <>
      {issues.length ? (
        <NoticeAlert
          noticeKey={`overview-issues:${issues.map((item) => `${item.platform}-${item.id}-${item.health}-${item.sync}`).join()}`}
          tone="warning"
          title={t('issues.title', { count: issues.length })}
          description={t('issues.description', {
            names: issues.map((item) => item.name).join(', '),
          })}
        />
      ) : null}
      {lateData.map((platform) => (
        <NoticeAlert
          noticeKey={`overview-history:${platform}:${summary.dataSince[platform]}`}
          key={platform}
          tone="info"
          title={t('dataSince', {
            platform: t(`platformNames.${platform}`),
            date: formatDate(summary.dataSince[platform]!, locale),
          })}
        />
      ))}

      <OverviewKpiCards summary={summary} platforms={platforms} compare={compare} />

      <div className="grid gap-4 xl:grid-cols-3">
        <PlatformTrendCard
          className="xl:col-span-2"
          trend={summary.trend}
          platforms={platforms}
          compare={compare}
        />
        <HighlightsCard highlights={highlights} loadingMore={details.isPending} />
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <PlatformMixCard
          className="xl:col-span-2"
          platforms={summary.platforms}
          compare={compare}
          period={periodParams}
        />
        <PublishingCard query={publishing} />
      </div>

      {summary.accounts.length > 1 ? (
        <AccountsCard accounts={summary.accounts} compare={compare} period={periodParams} />
      ) : null}

      <div className="grid gap-4 xl:grid-cols-3">
        <DetailsCard
          primary
          className={detailsFailed ? 'xl:col-span-3' : 'xl:col-span-2'}
          details={details}
          title={t('topContent.title')}
          render={(data) => <TopContentCard topContent={data.topContent} />}
        />
        <DetailsCard
          details={details}
          title={t('formats.title')}
          render={(data) => <FormatsCard formats={data.formats} />}
        />
      </div>

      <DetailsCard
        details={details}
        title={t('postingTimes.title')}
        render={(data) => (
          <PostingTimesCard postingTimes={data.postingTimes} platforms={platforms} />
        )}
      />

      <ConnectionsCard connections={summary.connections} />
    </>
  )
}

/** A content card: a spinner in its place while the details load, an error with retry if they fail. */
function DetailsCard({
  details,
  title,
  render,
  primary = false,
  className = '',
}: {
  details: ReturnType<typeof useOverviewDetails>
  /** Shows the error of the shared request; the other cards step aside. */
  primary?: boolean
  title: string
  render: (data: NonNullable<ReturnType<typeof useOverviewDetails>['data']>) => ReactNode
  className?: string
}) {
  const { t } = useTranslation('overview')
  const errorMessage = useApiErrorMessage('overview')
  if (details.data)
    return (
      <div
        className={`grid transition-opacity duration-fast ${details.isPlaceholderData ? 'opacity-60' : ''} ${className}`}
        aria-busy={details.isPlaceholderData}
      >
        {render(details.data)}
      </div>
    )
  if (details.isError && !primary) return null
  return (
    <DashboardCard className={className} title={title} description={t('detailsLoading')}>
      {details.isError ? (
        <SectionError
          title={errorMessage(details.error, t('loadError'))}
          retryLabel={t('retry')}
          onRetry={() => void details.refetch()}
        />
      ) : (
        <div role="status" aria-label={t('loading')} className="flex justify-center py-12">
          <Spin />
        </div>
      )}
    </DashboardCard>
  )
}

function NoAccountsState({ platforms }: { platforms: Platform[] }) {
  const { t } = useTranslation('overview')
  const navigate = useNavigate()
  return (
    <div className="py-8 md:py-16">
      <EmptyState
        title={t('noAccountsTitle')}
        description={t('noAccountsDescription')}
        action={
          <div className="flex flex-wrap justify-center gap-2">
            {platforms.map((platform, index) => {
              const { Icon, name, path } = PLATFORM_META[platform]
              return (
                <Button
                  key={platform}
                  variant={index === 0 ? 'primary' : undefined}
                  icon={<Icon aria-hidden />}
                  onClick={() => navigate(path)}
                >
                  {t('connectPlatform', { platform: name })}
                </Button>
              )
            })}
          </div>
        }
      />
    </div>
  )
}

/** Mirrors the overview endpoints: presets are the last N whole days, ending yesterday. */
function resolvePeriod(
  range: DateRange,
  since: string,
  until: string,
): { since: string; until: string } {
  if (since && until) return { since, until }
  const days = Number(range.slice(0, -1))
  const end = new Date(Date.now() - 86_400_000)
  const start = new Date(end.getTime() - (days - 1) * 86_400_000)
  return { since: start.toISOString().slice(0, 10), until: end.toISOString().slice(0, 10) }
}
