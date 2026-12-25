import type { TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'
import { useApiErrorMessage } from '@/shared/hooks'
import {
  IconArrowUp,
  IconHeart,
  IconLike,
  IconMembers,
  IconPost,
  IconProfile,
  IconView,
  SectionError,
  Spin,
  StatCards,
  type StatCardItem,
} from '@/shared/ui'
import {
  useInstagramDashboard,
  type InstagramAccountDto,
  type InstagramDashboardDto,
  type InstagramQuery,
} from '../../api'
import {
  InstagramAccountPerformanceCard,
  InstagramFollowerGrowthCard,
  InstagramFormatsCard,
  InstagramInteractionMixCard,
  InstagramPostingTimesCard,
  InstagramTopPostsCard,
  InstagramTrendCard,
} from './InstagramDashboardCards'

/** The Instagram statistics overview, laid out like the other platforms'. */
export function InstagramDashboard({
  brandId,
  query,
  accounts,
  onSelectAccount,
}: {
  brandId: string
  query: InstagramQuery
  accounts: InstagramAccountDto[]
  onSelectAccount: (accountId: string) => void
}) {
  const { t } = useTranslation('instagram')
  const errorMessage = useApiErrorMessage('instagram')
  const dashboard = useInstagramDashboard(brandId, query)
  const compare = query.compare === 'previous'

  if (dashboard.isPending)
    return (
      <div role="status" aria-label={t('common.loading')} className="flex justify-center py-16">
        <Spin size="lg" />
      </div>
    )
  if (dashboard.isError || !dashboard.data)
    return (
      <SectionError
        title={errorMessage(dashboard.error, t('common.loadError'))}
        retryLabel={t('common.retry')}
        onRetry={() => void dashboard.refetch()}
      />
    )

  const data = dashboard.data

  return (
    <div
      className={`grid gap-4 transition-opacity duration-fast ${dashboard.isPlaceholderData ? 'opacity-60' : ''}`}
      aria-busy={dashboard.isPlaceholderData}
    >
      <StatCards items={statItems(data, compare, t)} />
      <div className="grid gap-4 xl:grid-cols-3">
        <InstagramTrendCard className="xl:col-span-2" dashboard={data} compare={compare} />
        <InstagramInteractionMixCard interactions={data.interactions} />
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <InstagramFollowerGrowthCard dashboard={data} />
        <InstagramPostingTimesCard postingTimes={data.postingTimes} />
      </div>
      {query.accountId === 'all' && data.accounts.length > 1 ? (
        <InstagramAccountPerformanceCard
          rows={data.accounts}
          accounts={accounts}
          compare={compare}
          onSelectAccount={onSelectAccount}
        />
      ) : null}
      <div className="grid items-start gap-4 xl:grid-cols-3">
        <InstagramTopPostsCard className="xl:col-span-2" topPosts={data.topPosts} />
        <InstagramFormatsCard formats={data.formats} />
      </div>
    </div>
  )
}

function statItems(
  data: InstagramDashboardDto,
  compare: boolean,
  t: TFunction<'instagram'>,
): StatCardItem[] {
  const { kpis } = data
  const item = (
    key: keyof InstagramDashboardDto['kpis'],
    icon: StatCardItem['icon'],
    extra: Partial<StatCardItem> = {},
  ): StatCardItem => ({
    key,
    label: t(`metrics.${key}`),
    value: kpis[key].value,
    // With comparison off there is no previous period, so no change is shown at all.
    ...(compare ? { change: kpis[key].change } : {}),
    icon,
    ...extra,
  })
  return [
    item('views', <IconView aria-hidden />, { hint: t('hints.views') }),
    item('viewers', <IconMembers aria-hidden />, { hint: t('hints.viewers') }),
    item('interactions', <IconLike aria-hidden />, { hint: t('hints.interactions') }),
    item('engagementRate', <IconHeart aria-hidden />, {
      unit: 'percent',
      hint: t('hints.engagementRate'),
    }),
    item('followers', <IconMembers aria-hidden />),
    item('netFollowers', <IconArrowUp aria-hidden />, { hint: t('hints.netFollowers') }),
    item('posts', <IconPost aria-hidden />, { hint: t('hints.posts') }),
    item('profileViews', <IconProfile aria-hidden />),
  ]
}
