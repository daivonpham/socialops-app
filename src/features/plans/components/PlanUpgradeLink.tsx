import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { useOwnedPlan } from '../api'
import { PLANS_ROUTES } from '../config/plans.routes'

/** "See plans", for the one person who can change the plan of this Workspace. */
export function PlanUpgradeLink() {
  const { t } = useTranslation('plans')
  if (!useOwnedPlan()) return null
  return (
    <Link
      to={PLANS_ROUTES.PLAN}
      className="rounded-sm text-label-sm text-link underline outline-none focus-visible:focus-ring"
    >
      {t('line.see')}
    </Link>
  )
}
