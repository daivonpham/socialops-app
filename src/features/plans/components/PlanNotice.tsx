import { useTranslation } from 'react-i18next'
import { useLocation, useNavigate } from 'react-router-dom'
import { useActiveBrand, useActiveWorkspace } from '@/shared/scope'
import { Alert, Button } from '@/shared/ui'
import { useOwnedPlan, useWorkspacePlan } from '../api'
import { PLANS_ROUTES } from '../config/plans.routes'

/**
 * Above the content once something is locked for being over the plan. The days to choose what to
 * keep get no banner: the bell and the plan page tell of them.
 */
export function PlanNotice() {
  const { t } = useTranslation('plans')
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const { workspaceId } = useActiveWorkspace()
  const { brandId } = useActiveBrand()
  const workspacePlan = useWorkspacePlan(workspaceId).data
  const mine = useOwnedPlan()
  // The plan page tells the same in full.
  if (!workspacePlan || pathname === PLANS_ROUTES.PLAN) return null

  if (workspacePlan.isOwner) {
    if (!mine || mine.state !== 'locked') return null
    return (
      <div className="px-4 pt-4 md:px-5 xl:px-6">
        <Alert
          tone="warning"
          variant="soft"
          title={t('notice.locked', { plan: mine.plan.name })}
          action={
            <Button size="sm" onClick={() => navigate(PLANS_ROUTES.PLAN)}>
              {t('notice.see')}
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
