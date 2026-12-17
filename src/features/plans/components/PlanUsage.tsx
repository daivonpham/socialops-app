import { useTranslation } from 'react-i18next'
import { formatNumber, resolveLocale } from '@/shared/i18n'
import { Progress } from '@/shared/ui'
import type { MyPlan } from '../api'
import { PLAN_ITEMS, planLimit } from '../model/plan'

/** Each thing the plan counts, with how much of it is used. */
export function PlanUsage({ mine }: { mine: MyPlan }) {
  const { t, i18n } = useTranslation('plans')
  const locale = resolveLocale(i18n.language)
  const { plan, usage } = mine
  const rows = [
    {
      key: 'credits' as const,
      used: usage.credits,
      limit: plan.aiEnabled ? plan.aiMonthlyCredits : 0,
    },
    ...PLAN_ITEMS.map((key) => ({
      key,
      used: usage[key],
      limit: planLimit(plan, key),
    })),
  ]
  return (
    <dl className="grid gap-x-8 gap-y-5 sm:grid-cols-2 xl:grid-cols-3">
      {rows.map(({ key, used, limit }) => {
        const label = t(`items.${key}`)
        const over = limit !== null && used > limit
        const noAi = key === 'credits' && !plan.aiEnabled
        return (
          <div key={key} className="min-w-0">
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-body-sm text-text-secondary">{label}</dt>
              <dd
                className={
                  'text-label-md tabular-nums ' + (over ? 'text-warning-700' : 'text-text-primary')
                }
              >
                {noAi
                  ? t('page.noAi')
                  : limit === null
                    ? `${formatNumber(used, locale)} · ${t('page.unlimited')}`
                    : `${formatNumber(used, locale)}/${formatNumber(limit, locale)}`}
              </dd>
            </div>
            {limit !== null && !noAi ? (
              <Progress
                percent={limit ? Math.min(100, (used / limit) * 100) : 100}
                ariaLabel={`${label}: ${t('page.used', { used, limit })}`}
              />
            ) : null}
          </div>
        )
      })}
    </dl>
  )
}
