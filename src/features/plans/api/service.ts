import { apiClient } from '@/shared/api/client'
import type { CommonApiResponse } from '@/shared/api/types'
import type {
  CreatePaymentInput,
  KeepPlanItemsInput,
  MyPlan,
  PaymentOffers,
  PaymentOrder,
  PlanOption,
  PlanWorkspaceItem,
  WorkspacePlan,
} from './types'

export async function getPlanOptions() {
  const { data } = await apiClient.get<CommonApiResponse<PlanOption[]>>('/plans')
  return data.data
}

export async function getMyPlan() {
  const { data } = await apiClient.get<CommonApiResponse<MyPlan>>('/plans/mine')
  return data.data
}

export async function getMyPlanItems() {
  const { data } = await apiClient.get<CommonApiResponse<PlanWorkspaceItem[]>>('/plans/mine/items')
  return data.data
}

export async function keepPlanItems(input: KeepPlanItemsInput) {
  const { data } = await apiClient.put<CommonApiResponse<PlanWorkspaceItem[]>>(
    '/plans/mine/keep',
    input,
  )
  return data.data
}

export async function getWorkspacePlan(workspaceId: string) {
  const { data } = await apiClient.get<CommonApiResponse<WorkspacePlan>>(
    `/workspaces/${workspaceId}/plan`,
  )
  return data.data
}

export async function getPaymentOffers() {
  const { data } = await apiClient.get<CommonApiResponse<PaymentOffers>>('/payments/offers')
  return data.data
}

export async function getPayments() {
  const { data } = await apiClient.get<CommonApiResponse<PaymentOrder[]>>('/payments/orders')
  return data.data
}

export async function getPayment(id: string) {
  const { data } = await apiClient.get<CommonApiResponse<PaymentOrder>>(`/payments/orders/${id}`)
  return data.data
}

export async function createPayment(input: CreatePaymentInput) {
  const { data } = await apiClient.post<CommonApiResponse<PaymentOrder>>('/payments/orders', input)
  return data.data
}

export async function cancelPayment(id: string) {
  const { data } = await apiClient.post<CommonApiResponse<PaymentOrder>>(
    `/payments/orders/${id}/cancel`,
  )
  return data.data
}

export async function getInvoiceUrl(id: string) {
  const { data } = await apiClient.get<CommonApiResponse<{ url: string }>>(
    `/payments/orders/${id}/invoice`,
  )
  return data.data.url
}
