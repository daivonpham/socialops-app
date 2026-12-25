import { apiClient } from '@/shared/api/client'
import type { CommonApiResponse } from '@/shared/api/types'
import type {
  InstagramAccountOptionDto,
  InstagramDashboardDto,
  InstagramIntegrationDto,
  InstagramMediaDetailDto,
  InstagramMediaListDto,
  InstagramMediaQuery,
  InstagramPublishingLimitDto,
  InstagramQuery,
} from './types'

const params = (query: InstagramQuery) => ({
  accountId: query.accountId,
  range: query.range,
  since: query.since || undefined,
  until: query.until || undefined,
  compare: query.compare,
})

export async function getInstagramIntegration(brandId: string) {
  const { data } = await apiClient.get<CommonApiResponse<InstagramIntegrationDto>>(
    `/brands/${brandId}/instagram`,
  )
  return data.data
}

export async function startInstagramConnect(brandId: string) {
  const { data } = await apiClient.post<CommonApiResponse<{ authorizationUrl: string }>>(
    `/brands/${brandId}/social-accounts/instagram/connect`,
    {},
  )
  return data.data
}

export async function getInstagramOptions(brandId: string, connectionId: string) {
  const { data } = await apiClient.get<CommonApiResponse<InstagramAccountOptionDto[]>>(
    `/brands/${brandId}/social-accounts/instagram/connections/${connectionId}/accounts`,
  )
  return data.data
}

export async function selectInstagramAccounts(
  brandId: string,
  input: { connectionId: string; accountIds: string[] },
) {
  const { data } = await apiClient.post<CommonApiResponse<InstagramIntegrationDto>>(
    `/brands/${brandId}/social-accounts/instagram/select`,
    input,
  )
  return data.data
}

export async function reconnectInstagramAccount(brandId: string, accountId: string) {
  const { data } = await apiClient.post<CommonApiResponse<InstagramIntegrationDto>>(
    `/brands/${brandId}/instagram/accounts/${accountId}/reconnect`,
    {},
  )
  return data.data
}

/** One account, or every account of the Brand. */
export async function disconnectInstagram(brandId: string, accountId?: string) {
  const { data } = await apiClient.delete<CommonApiResponse<InstagramIntegrationDto>>(
    `/brands/${brandId}/instagram${accountId ? `/accounts/${accountId}` : ''}`,
  )
  return data.data
}

export async function getInstagramPublishingLimits(brandId: string) {
  const { data } = await apiClient.get<CommonApiResponse<InstagramPublishingLimitDto[]>>(
    `/brands/${brandId}/instagram/publishing-limit`,
  )
  return data.data
}

export async function getInstagramDashboard(brandId: string, query: InstagramQuery) {
  const { data } = await apiClient.get<CommonApiResponse<InstagramDashboardDto>>(
    `/brands/${brandId}/instagram/dashboard`,
    { params: params(query) },
  )
  return data.data
}

export async function getInstagramMedia(brandId: string, query: InstagramMediaQuery) {
  const { data } = await apiClient.get<CommonApiResponse<InstagramMediaListDto>>(
    `/brands/${brandId}/instagram/media`,
    {
      params: {
        ...params(query),
        type: query.type,
        search: query.search || undefined,
        sortBy: query.sortBy,
        sortOrder: query.sortOrder,
        page: query.page,
        limit: query.limit,
      },
    },
  )
  return data.data
}

export async function getInstagramMediaDetail(brandId: string, mediaId: string) {
  const { data } = await apiClient.get<CommonApiResponse<InstagramMediaDetailDto>>(
    `/brands/${brandId}/instagram/media/${encodeURIComponent(mediaId)}`,
  )
  return data.data
}

export async function refreshInstagram(brandId: string, accountId?: string) {
  const { data } = await apiClient.post<
    CommonApiResponse<{ queued: number; refreshAvailableAt: string | null }>
  >(`/brands/${brandId}/instagram/sync`, {}, { params: { accountId } })
  return data.data
}
