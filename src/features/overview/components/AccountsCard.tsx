import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { AppLocale } from '@/shared/i18n'
import { formatCompact, formatPercent, formatSigned } from '@/shared/lib/analyticsFormat'
import {
  Avatar,
  ChangePill,
  DashboardCard,
  DataTable,
  Sparkline,
  type DataTableColumn,
} from '@/shared/ui'
import type { OverviewAccountRow } from '../api'
import { accountPath } from '../model/platforms'
import { PlatformIcon } from '@/features/social-accounts'

const COLUMN_SIZE = {
  followers: 144,
  netFollowers: 112,
  views: 120,
  engagements: 112,
  engagementRate: 148,
  posts: 80,
} as const

/** Every Page and account of the Brand side by side, most viewed first. */
export function AccountsCard({
  accounts,
  compare,
  period,
  className,
}: {
  accounts: OverviewAccountRow[]
  compare: boolean
  period: Record<string, string>
  className?: string
}) {
  const { t, i18n } = useTranslation('overview')
  const locale = i18n.resolvedLanguage as AppLocale
  const navigate = useNavigate()
  const rows = useMemo(() => [...accounts].sort((a, b) => b.views - a.views), [accounts])

  const columns = useMemo<DataTableColumn<OverviewAccountRow>[]>(() => {
    const number = (
      key: 'followers' | 'netFollowers' | 'views' | 'engagements' | 'engagementRate' | 'posts',
      format: (row: OverviewAccountRow) => string,
      extra?: (row: OverviewAccountRow) => React.ReactNode,
    ): DataTableColumn<OverviewAccountRow> => ({
      key,
      dataIndex: key,
      title: t(`accounts.${key}`),
      // Wide enough for the header on one line, narrow enough for the whole table to fit a desktop.
      size: COLUMN_SIZE[key],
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
        title: t('accounts.account'),
        size: 220,
        render: (_, row) => (
          <span className="flex min-w-0 items-center gap-3">
            <span className="relative shrink-0">
              <Avatar name={row.name} src={row.avatarUrl} size="sm" />
              <span className="absolute -bottom-1 -right-1 flex rounded-full bg-bg-surface p-[1px]">
                <PlatformIcon platform={row.platform} className="text-caption" />
              </span>
            </span>
            <span className="grid min-w-0 gap-[2px]">
              <span className="truncate text-label-md text-text-primary">{row.name}</span>
              <span className="text-caption text-text-tertiary">
                {t(`platformNames.${row.platform}`)}
              </span>
            </span>
          </span>
        ),
      },
      number('followers', (row) => formatCompact(row.followers, locale)),
      number('netFollowers', (row) => formatSigned(row.netFollowers, locale)),
      number(
        'views',
        (row) => formatCompact(row.views, locale),
        compare ? (row) => <ChangePill change={row.viewsChange} locale={locale} /> : undefined,
      ),
      number('engagements', (row) => formatCompact(row.engagements, locale)),
      number('engagementRate', (row) => formatPercent(row.engagementRate, locale)),
      number('posts', (row) => formatCompact(row.posts, locale)),
      {
        key: 'trend',
        title: t('accounts.trend'),
        size: 160,
        render: (_, row) => (
          <Sparkline
            values={row.viewsSeries}
            tone={row.platform === 'facebook' ? 'info' : 'neutral'}
            className="h-8 w-32"
          />
        ),
      },
    ]
  }, [compare, locale, t])

  return (
    <DashboardCard
      className={className}
      title={t('accounts.title')}
      description={t('accounts.description')}
      hint={t('kpiHints.engagementRate')}
    >
      <div className="-mx-4 -mb-4 sm:-mx-5 sm:-mb-5">
        <DataTable
          data={rows}
          columns={columns}
          getRowId={(row) => `${row.platform}:${row.id}`}
          ariaLabel={t('accounts.title')}
          onRowClick={(row) => navigate(accountPath(row.platform, row.id, period))}
        />
      </div>
    </DashboardCard>
  )
}
