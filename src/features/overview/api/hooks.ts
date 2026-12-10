import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { getOverviewDetails, getOverviewSummary } from './service'
import type { OverviewQuery } from './types'

export const OVERVIEW_QUERY_KEYS = {
  root: (brandId: string | null) => ['overview', brandId] as const,
  summary: (brandId: string | null, query: OverviewQuery) =>
    ['overview', brandId, 'summary', query] as const,
  details: (brandId: string | null, query: OverviewQuery) =>
    ['overview', brandId, 'details', query] as const,
}

/** Figures come from the synced stores, which change at most every few minutes. */
const STALE_TIME = 60_000

export function useOverviewSummary(brandId: string | null, query: OverviewQuery) {
  return useQuery({
    queryKey: OVERVIEW_QUERY_KEYS.summary(brandId, query),
    queryFn: () => getOverviewSummary(brandId!, query),
    enabled: brandId !== null,
    staleTime: STALE_TIME,
    // Changing the period keeps the previous figures on screen until the new ones arrive.
    placeholderData: keepPreviousData,
  })
}

/**
 * Asked only once the summary is in (`enabled`), so the database serves the top of the screen
 * first and the posts after it.
 */
export function useOverviewDetails(brandId: string | null, query: OverviewQuery, enabled: boolean) {
  return useQuery({
    queryKey: OVERVIEW_QUERY_KEYS.details(brandId, query),
    queryFn: () => getOverviewDetails(brandId!, query),
    enabled: brandId !== null && enabled,
    staleTime: STALE_TIME,
    placeholderData: keepPreviousData,
  })
}
