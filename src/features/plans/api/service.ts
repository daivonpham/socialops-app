import { apiClient } from '@/shared/api/client'
import type { CommonApiResponse } from '@/shared/api/types'
import type {
  KeepPlanItemsInput,
  MyPlan,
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
