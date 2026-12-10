import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { usePlanningSummary } from '@/features/planning'
import { formatDateTime, formatNumber, type AppLocale } from '@/shared/i18n'
import { formatDayMonth, WEEKDAY_KEYS } from '@/shared/lib/analyticsFormat'
import { DashboardCard, SectionError, Spin, Tooltip } from '@/shared/ui'

const PLANNING_PATH = '/platforms/facebook/planning'

/** The plan ahead and what needs a hand: failed posts, approvals, empty days. */
export function PublishingCard({
  query,
  className,
}: {
  query: ReturnType<typeof usePlanningSummary>
  className?: string
}) {
  const { t, i18n } = useTranslation('overview')
  const locale = i18n.resolvedLanguage as AppLocale
  const data = query.data

  return (
    <DashboardCard
      className={className}
      title={t('publishing.title')}
      extra={
        <Link
          to={PLANNING_PATH}
          className="whitespace-nowrap rounded-sm text-label-md text-link outline-none hover:text-link-hover focus-visible:focus-ring"
        >
          {t('publishing.openPlanning')}
        </Link>
      }
    >
      {query.isPending ? (
        <div role="status" aria-label={t('loading')} className="flex justify-center py-8">
          <Spin />
        </div>
      ) : query.isError || !data ? (
        <SectionError
          title={t('loadError')}
          retryLabel={t('retry')}
          onRetry={() => void query.refetch()}
        />
      ) : (
        <div className="grid gap-4">
          {data.upcoming?.length ? <UpcomingDays days={data.upcoming} /> : null}
          <dl className="-mx-4 divide-y divide-border-subtle border-t border-border-subtle sm:-mx-5">
            <HealthRow label={t('publishing.publishedInRange')} value={data.publishedInRange} />
            <HealthRow
              label={t('publishing.scheduledNext7Days')}
              value={data.scheduledNext7Days}
              hint={
                data.nextScheduledAt
                  ? t('publishing.nextScheduledAt', {
                      time: formatDateTime(data.nextScheduledAt, locale),
                    })
                  : t('publishing.nextScheduledNone')
              }
            />
            <HealthRow
              label={t('publishing.needsAction')}
              value={data.needsAction}
              tone={data.needsAction ? 'error' : undefined}
              action={
                data.needsAction ? (
                  <ReviewLink to={`${PLANNING_PATH}?view=list&statusGroup=needs_action`} />
                ) : undefined
              }
            />
            <HealthRow
              label={t('publishing.pendingApproval')}
              value={data.pendingApproval}
              tone={data.pendingApproval ? 'warning' : undefined}
              action={
                data.pendingApproval ? (
                  <ReviewLink to={`${PLANNING_PATH}?view=list&approvalStatus=pending`} />
                ) : undefined
              }
            />
            <HealthRow label={t('publishing.inProgress')} value={data.inProgress} />
            <HealthRow label={t('publishing.drafts')} value={data.drafts} />
          </dl>
        </div>
      )}
    </DashboardCard>
  )
}

/** One box per day: filled when something is scheduled, empty boxes are gaps in the plan. */
function UpcomingDays({ days }: { days: Array<{ date: string; scheduled: number }> }) {
  const { t } = useTranslation('overview')
  const empty = days.filter((day) => day.scheduled === 0).length
  const weekday = (date: string) =>
    WEEKDAY_KEYS[(new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7] ?? 'mon'

  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-label-md text-text-secondary">{t('publishing.upcoming')}</span>
        <span className={`text-caption ${empty ? 'text-warning-700' : 'text-text-tertiary'}`}>
          {empty ? t('publishing.emptyDays', { count: empty }) : t('publishing.noEmptyDays')}
        </span>
      </div>
      <ol className="grid grid-cols-7 gap-1">
        {days.map((day) => (
          <li key={day.date}>
            <Tooltip
              title={t('publishing.dayCell', {
                date: `${t(`postingTimes.days.${weekday(day.date)}`)} ${formatDayMonth(day.date)}`,
                count: day.scheduled,
              })}
            >
              <span
                className={`flex h-9 flex-col items-center justify-center rounded-md text-caption tabular-nums ${
                  day.scheduled
                    ? 'bg-brand-100 text-brand-700'
                    : 'border border-dashed border-border-default text-text-tertiary'
                }`}
              >
                <span>{t(`postingTimes.days.${weekday(day.date)}`)}</span>
                <span className="font-semibold">{day.scheduled || '–'}</span>
              </span>
            </Tooltip>
          </li>
        ))}
      </ol>
    </div>
  )
}

function ReviewLink({ to }: { to: string }) {
  const { t } = useTranslation('overview')
  return (
    <Link to={to} className="text-label-sm text-link hover:text-link-hover">
      {t('publishing.review')}
    </Link>
  )
}

function HealthRow({
  label,
  value,
  hint,
  tone,
  action,
}: {
  label: string
  value: number
  hint?: string
  tone?: 'error' | 'warning'
  action?: ReactNode
}) {
  const { i18n } = useTranslation('overview')
  const valueClass =
    tone === 'error'
      ? 'text-error-700'
      : tone === 'warning'
        ? 'text-warning-700'
        : 'text-text-primary'
  return (
    <div className="flex items-center justify-between gap-3 px-4 py-3 sm:px-5">
      <div className="min-w-0">
        <dt className="text-body-sm text-text-secondary">{label}</dt>
        {hint ? <p className="mt-[2px] text-caption text-text-tertiary">{hint}</p> : null}
      </div>
      <dd className="flex shrink-0 items-center gap-3">
        {action}
        <span className={`text-heading-4 tabular-nums ${valueClass}`}>
          {formatNumber(value, i18n.resolvedLanguage as AppLocale)}
        </span>
      </dd>
    </div>
  )
}
