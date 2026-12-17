import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { formatNumber, resolveLocale } from '@/shared/i18n'
import { useActiveWorkspace } from '@/shared/scope'
import { Button, IconPlan, Modal } from '@/shared/ui'
import { useMyPlan, usePlanOptions, useWorkspacePlan } from '../api'
import { PLANS_ROUTES } from '../config/plans.routes'
import { planLimit, planWithMore, type PlanNeed } from '../model/plan'

/**
 * Why something cannot be added under the plan, and which plan allows it. Someone who does not own
 * the plan is told who can change it, and sees no usage or price.
 */
export function PlanLimitModal({
  need,
  open,
  onClose,
}: {
  need: PlanNeed
  open: boolean
  onClose: () => void
}) {
  const { t, i18n } = useTranslation('plans')
  const locale = resolveLocale(i18n.language)
  const navigate = useNavigate()
  const { workspaceId } = useActiveWorkspace()
  const workspacePlan = useWorkspacePlan(workspaceId).data
  const isOwner = need === 'workspaces' || (workspacePlan?.isOwner ?? false)
  const mine = useMyPlan(open && isOwner).data
  const options = usePlanOptions(open && isOwner).data ?? []

  const limit = mine && need !== 'reportExport' ? planLimit(mine.plan, need) : null
  const better = mine ? planWithMore(options, mine.plan, need) : undefined
  const betterLimit = better && need !== 'reportExport' ? planLimit(better, need) : null
  const planName = mine?.plan.name ?? workspacePlan?.planName ?? ''

  return (
    <Modal
      open={open}
      width={440}
      title={t(`limit.title.${need}`)}
      headerIcon={<IconPlan aria-hidden />}
      headerDescription={planName ? t('planName', { name: planName }) : undefined}
      onClose={onClose}
      footer={
        <div className="flex justify-end gap-3">
          <Button onClick={onClose}>{t('limit.close')}</Button>
          {isOwner ? (
            <Button
              variant="primary"
              onClick={() => {
                onClose()
                navigate(PLANS_ROUTES.PLAN)
              }}
            >
              {t('limit.see')}
            </Button>
          ) : null}
        </div>
      }
    >
      <div className="grid gap-2 py-2 text-body-md text-text-secondary">
        {need === 'reportExport' ? (
          <p>{t('limit.notIncluded', { plan: planName })}</p>
        ) : mine && limit !== null ? (
          <p>
            {t('limit.used', {
              plan: planName,
              limit: formatNumber(limit, locale),
              used: formatNumber(mine.usage[need], locale),
            })}
          </p>
        ) : null}
        {!isOwner ? (
          <p>{t('limit.askOwner')}</p>
        ) : better ? (
          <p className="text-text-primary">
            {need === 'reportExport'
              ? t('limit.moreIncluded', { plan: better.name })
              : betterLimit === null
                ? t('limit.moreUnlimited', { plan: better.name })
                : t('limit.more', {
                    plan: better.name,
                    limit: formatNumber(betterLimit, locale),
                  })}
          </p>
        ) : null}
      </div>
    </Modal>
  )
}
