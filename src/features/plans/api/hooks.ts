import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useActiveWorkspace } from '@/shared/scope'
import {
  getMyPlan,
  getMyPlanItems,
  getPlanOptions,
  getWorkspacePlan,
  keepPlanItems,
} from './service'

export const PLAN_QUERY_KEYS = {
  /** Invalidate this after anything that counts towards a plan is added or removed. */
  all: () => ['plans'] as const,
  options: () => ['plans', 'options'] as const,
  mine: () => ['plans', 'mine'] as const,
  items: () => ['plans', 'items'] as const,
  workspace: (workspaceId: string | null) => ['plans', 'workspace', workspaceId] as const,
}

// A plan is changed by SocialOps and Credits by the AI, so neither follows from a click here.
const LIVE = { refetchInterval: 5 * 60_000, refetchOnWindowFocus: true } as const

export function usePlanOptions(enabled = true) {
  return useQuery({ queryKey: PLAN_QUERY_KEYS.options(), queryFn: getPlanOptions, enabled })
}

export function useMyPlan(enabled = true) {
  return useQuery({ queryKey: PLAN_QUERY_KEYS.mine(), queryFn: getMyPlan, enabled, ...LIVE })
}

export function useMyPlanItems(enabled = true) {
  return useQuery({ queryKey: PLAN_QUERY_KEYS.items(), queryFn: getMyPlanItems, enabled })
}

export function useWorkspacePlan(workspaceId: string | null) {
  return useQuery({
    queryKey: PLAN_QUERY_KEYS.workspace(workspaceId),
    queryFn: () => getWorkspacePlan(workspaceId!),
    enabled: workspaceId !== null,
    ...LIVE,
  })
}

/** My plan while I am in a Workspace I own; nothing in someone else's, whose usage is theirs. */
export function useOwnedPlan() {
  const { workspaceId } = useActiveWorkspace()
  const isOwner = useWorkspacePlan(workspaceId).data?.isOwner ?? false
  const mine = useMyPlan(isOwner)
  return isOwner ? mine.data : undefined
}

export function useKeepPlanItems() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: keepPlanItems,
    onSuccess: (items) => client.setQueryData(PLAN_QUERY_KEYS.items(), items),
  })
}

export function useRefreshPlan() {
  const client = useQueryClient()
  return () => client.invalidateQueries({ queryKey: PLAN_QUERY_KEYS.all() })
}
