import { useActiveWorkspace } from '@/shared/scope'
import { useMyPlan, useOwnedPlan, useWorkspacePlan } from '../api'
import { planRoom, type PlanItem, type PlanNeed } from './plan'

/**
 * Whether the plan is known to have no room for one more, to say so before a form is filled in.
 * False while unknown and in someone else's Workspace: the API has the last word either way.
 */
export function usePlanFull(need: PlanNeed): boolean {
  const { workspaceId } = useActiveWorkspace()
  const workspacePlan = useWorkspacePlan(workspaceId).data
  const owned = useOwnedPlan()
  // A new Workspace always counts towards one's own plan.
  const mine = useMyPlan(need === 'workspaces').data
  if (need === 'reportExport') return workspacePlan?.reportExport === false
  const plan = need === 'workspaces' ? mine : owned
  return plan ? planRoom(plan, need) === 0 : false
}

/** How many more fit in the plan of the Workspace I am in; null without a limit or when unknown. */
export function usePlanRoom(item: PlanItem): number | null {
  const owned = useOwnedPlan()
  return owned ? planRoom(owned, item) : null
}
