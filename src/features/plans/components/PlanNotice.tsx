import { useTranslation } from 'react-i18next'
import { useLocation, useNavigate } from 'react-router-dom'
import { formatDate } from '@/shared/i18n'
import { useActiveBrand, useActiveWorkspace } from '@/shared/scope'
import { Alert, Button } from '@/shared/ui'
import { useOwnedPlan, useWorkspacePlan } from '../api'
import { PLANS_ROUTES } from '../config/plans.routes'

/** Above the content while a plan is over its limits: what happens, and the one thing to do. */
export function PlanNotice() {
  const { t, i18n } = useTranslation('plans')
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const { workspaceId } = useActiveWorkspace()
  const { brandId } = useActiveBrand()
  const workspacePlan = useWorkspacePlan(workspaceId).data
  const mine = useOwnedPlan()
  // The plan page tells the same in full.
  if (!workspacePlan || pathname === PLANS_ROUTES.PLAN) return null

  if (workspacePlan.isOwner) {
    if (!mine || mine.state === 'ok') return null
    const grace = mine.state === 'grace'
    return (
      <div className="px-4 pt-4 md:px-5 xl:px-6">
        <Alert
          tone="warning"
          variant="soft"
          title={t(grace ? 'notice.grace' : 'notice.locked', {
            plan: mine.plan.name,
            date: mine.enforceAt ? formatDate(mine.enforceAt, i18n.language) : '',
          })}
          action={
            <Button size="sm" onClick={() => navigate(PLANS_ROUTES.PLAN)}>
              {t(grace ? 'notice.choose' : 'notice.see')}
            </Button>
          }
        />
      </div>
    )
  }
  const locked = workspacePlan.workspaceLocked
    ? 'notice.workspaceLocked'
    : brandId && workspacePlan.lockedBrandIds.includes(brandId)
      ? 'notice.brandLocked'
      : null
  return locked ? (
    <div className="px-4 pt-4 md:px-5 xl:px-6">
      <Alert tone="warning" variant="soft" title={t(locked)} />
    </div>
  ) : null
}
