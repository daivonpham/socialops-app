import { apiClient } from '@/shared/api/client'
import type { CommonApiResponse } from '@/shared/api/types'
import type { OverviewDetailsDto, OverviewQuery, OverviewSummaryDto } from './types'

const params = (query: OverviewQuery) => ({
  range: query.range,
  since: query.since || undefined,
  until: query.until || undefined,
  compare: query.compare,
})

/** KPIs, trend, platforms, accounts and connections: light, so the screen shows these first. */
export async function getOverviewSummary(brandId: string, query: OverviewQuery) {
  const { data } = await apiClient.get<CommonApiResponse<OverviewSummaryDto>>(
    `/brands/${brandId}/overview/summary`,
    { params: params(query) },
  )
  return data.data
}

/** Top content, posting times and formats: reads the posts, so it comes after the summary. */
export async function getOverviewDetails(brandId: string, query: OverviewQuery) {
  const { data } = await apiClient.get<CommonApiResponse<OverviewDetailsDto>>(
    `/brands/${brandId}/overview/details`,
    { params: params(query) },
  )
  return data.data
}
