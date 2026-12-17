import { useTranslation } from 'react-i18next'
import { formatNumber, resolveLocale } from '@/shared/i18n'
import { useOwnedPlan } from '../api'
import { planLimit, type PlanItem } from '../model/plan'
import { PlanUpgradeLink } from './PlanUpgradeLink'

/** "Channels in your plan: 3 of 10", where they are added. Only the plan's Owner sees it. */
export function PlanUsageLine({ item }: { item: PlanItem }) {
  const { t, i18n } = useTranslation('plans')
  const locale = resolveLocale(i18n.language)
  const mine = useOwnedPlan()
  const limit = mine ? planLimit(mine.plan, item) : null
  if (!mine || limit === null) return null
  const used = mine.usage[item]
  const full = used >= limit
  return (
    <p className={'text-body-sm ' + (full ? 'text-warning-700' : 'text-text-tertiary')}>
      {t('line.used', {
        item: t(`items.${item}`),
        used: formatNumber(used, locale),
        limit: formatNumber(limit, locale),
      })}
      {full ? (
        <>
          {' · '}
          <PlanUpgradeLink />
        </>
      ) : null}
    </p>
  )
}
