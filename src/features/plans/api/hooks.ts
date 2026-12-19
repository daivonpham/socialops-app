import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useActiveWorkspace } from '@/shared/scope'
import {
  cancelPayment,
  createPayment,
  getMyPlan,
  getMyPlanItems,
  getPayment,
  getPaymentOffers,
  getPayments,
  getPlanOptions,
  getWorkspacePlan,
  keepPlanItems,
} from './service'
import type { PaymentOrder } from './types'

export { getInvoiceUrl } from './service'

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

const PAYMENT_QUERY_KEYS = {
  all: ['payments'] as const,
  offers: ['payments', 'offers'] as const,
  list: ['payments', 'list'] as const,
  detail: (id: string) => ['payments', 'detail', id] as const,
}

/** Someone with the code open waits for the app to notice; late money is worth a slower look. */
const POLL_MS: Partial<Record<PaymentOrder['state'], number>> = {
  waiting: 4_000,
  checking: 4_000,
  expired: 20_000,
}

export function usePaymentOffers() {
  return useQuery({ queryKey: PAYMENT_QUERY_KEYS.offers, queryFn: getPaymentOffers })
}

export function usePayments() {
  return useQuery({ queryKey: PAYMENT_QUERY_KEYS.list, queryFn: getPayments })
}

export function usePayment(id: string) {
  return useQuery({
    queryKey: PAYMENT_QUERY_KEYS.detail(id),
    queryFn: () => getPayment(id),
    refetchInterval: ({ state }) => (state.data && POLL_MS[state.data.state]) ?? false,
    refetchOnWindowFocus: true,
  })
}

export function useCreatePayment() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: createPayment,
    onSuccess: (order) => client.setQueryData(PAYMENT_QUERY_KEYS.detail(order.id), order),
    // A refused order means what was shown no longer holds.
    onSettled: () => client.invalidateQueries({ queryKey: PAYMENT_QUERY_KEYS.offers }),
  })
}

export function useCancelPayment() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: cancelPayment,
    onSettled: () => client.invalidateQueries({ queryKey: PAYMENT_QUERY_KEYS.all }),
  })
}

/** Once an order moved on: what plans cost now, and the history. */
export function useRefreshPayments() {
  const client = useQueryClient()
  return () =>
    Promise.all([
      client.invalidateQueries({ queryKey: PAYMENT_QUERY_KEYS.offers }),
      client.invalidateQueries({ queryKey: PAYMENT_QUERY_KEYS.list }),
    ])
}
