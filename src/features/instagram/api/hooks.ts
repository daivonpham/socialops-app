import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useRefreshPlan } from '@/features/plans'
import { SOCIAL_ACCOUNT_QUERY_KEYS } from '@/features/social-accounts'
import {
  disconnectInstagram,
  getInstagramDashboard,
  getInstagramIntegration,
  getInstagramMedia,
  getInstagramMediaDetail,
  getInstagramOptions,
  getInstagramPublishingLimits,
  reconnectInstagramAccount,
  refreshInstagram,
  selectInstagramAccounts,
  startInstagramConnect,
} from './service'
import type { InstagramIntegrationDto, InstagramMediaQuery, InstagramQuery } from './types'

export const INSTAGRAM_QUERY_KEYS = {
  root: (brandId: string | null) => ['instagram', brandId] as const,
  integration: (brandId: string | null) => ['instagram', brandId, 'integration'] as const,
  options: (brandId: string | null, connectionId: string | null) =>
    ['instagram', brandId, 'options', connectionId] as const,
  limits: (brandId: string | null) => ['instagram', brandId, 'limits'] as const,
  dashboard: (brandId: string | null, query: InstagramQuery) =>
    ['instagram', brandId, 'dashboard', query] as const,
  media: (brandId: string | null, query: InstagramMediaQuery) =>
    ['instagram', brandId, 'media', query] as const,
  mediaDetail: (brandId: string | null, mediaId: string | null) =>
    ['instagram', brandId, 'media-detail', mediaId] as const,
}

/** Polls while an account has never finished a sync, so the first figures show up on their own. */
function isWaitingForFirstSync(data: InstagramIntegrationDto | undefined): boolean {
  return Boolean(
    data?.accounts.some(
      ({ sync }) => !sync.lastSyncedAt && sync.status !== 'failed' && sync.status !== 'paused',
    ),
  )
}

export function useInstagramIntegration(brandId: string | null) {
  return useQuery({
    queryKey: INSTAGRAM_QUERY_KEYS.integration(brandId),
    queryFn: () => getInstagramIntegration(brandId!),
    enabled: Boolean(brandId),
    refetchInterval: (query) => (isWaitingForFirstSync(query.state.data) ? 5_000 : false),
  })
}

/** The accounts a login that just finished shares. */
export function useInstagramOptions(brandId: string | null, connectionId: string | null) {
  return useQuery({
    queryKey: INSTAGRAM_QUERY_KEYS.options(brandId, connectionId),
    queryFn: () => getInstagramOptions(brandId!, connectionId!),
    enabled: Boolean(brandId && connectionId),
    staleTime: 0,
    refetchOnWindowFocus: false,
    retry: false,
  })
}

/** Posts published in the last 24 hours against Instagram's limit, per account. */
export function useInstagramPublishingLimits(brandId: string | null, enabled = true) {
  return useQuery({
    queryKey: INSTAGRAM_QUERY_KEYS.limits(brandId),
    queryFn: () => getInstagramPublishingLimits(brandId!),
    enabled: Boolean(brandId) && enabled,
    staleTime: 60_000,
    retry: false,
  })
}

export function useInstagramDashboard(brandId: string | null, query: InstagramQuery) {
  return useQuery({
    queryKey: INSTAGRAM_QUERY_KEYS.dashboard(brandId, query),
    queryFn: () => getInstagramDashboard(brandId!, query),
    enabled: Boolean(brandId),
    placeholderData: keepPreviousData,
  })
}

export function useInstagramMedia(brandId: string | null, query: InstagramMediaQuery) {
  return useQuery({
    queryKey: INSTAGRAM_QUERY_KEYS.media(brandId, query),
    queryFn: () => getInstagramMedia(brandId!, query),
    enabled: Boolean(brandId),
    placeholderData: keepPreviousData,
  })
}

export function useInstagramMediaDetail(brandId: string | null, mediaId: string | null) {
  return useQuery({
    queryKey: INSTAGRAM_QUERY_KEYS.mediaDetail(brandId, mediaId),
    queryFn: () => getInstagramMediaDetail(brandId!, mediaId!),
    enabled: Boolean(brandId && mediaId),
  })
}

/** Opens Meta's login in a popup: the person signs in with Instagram or with Facebook. */
export function useConnectInstagram() {
  return useMutation({
    mutationFn: async (brandId: string) => {
      const popup = window.open(
        'about:blank',
        'socialops-instagram-oauth',
        'popup=yes,width=720,height=760',
      )
      try {
        const result = await startInstagramConnect(brandId)
        return { ...result, popup }
      } catch (error) {
        popup?.close()
        throw error
      }
    },
    onSuccess: ({ authorizationUrl, popup }) => {
      if (popup) popup.location.href = authorizationUrl
      else window.location.assign(authorizationUrl)
    },
  })
}

/** Refetches what a connection change touches: this screen, the channel counts and the plan. */
export function useRefreshInstagramConnection(brandId: string | null) {
  const client = useQueryClient()
  const refreshPlan = useRefreshPlan()
  return async () => {
    void refreshPlan()
    await Promise.all([
      client.invalidateQueries({ queryKey: INSTAGRAM_QUERY_KEYS.root(brandId) }),
      client.invalidateQueries({ queryKey: SOCIAL_ACCOUNT_QUERY_KEYS.counts(brandId) }),
    ])
  }
}

export function useSelectInstagramAccounts(brandId: string | null) {
  const refresh = useRefreshInstagramConnection(brandId)
  return useMutation({
    mutationFn: (input: { connectionId: string; accountIds: string[] }) =>
      selectInstagramAccounts(brandId!, input),
    onSuccess: refresh,
  })
}

/** Checks the account with the access already held; only a login can fix the rest. */
export function useReconnectInstagramAccount(brandId: string | null) {
  const refresh = useRefreshInstagramConnection(brandId)
  return useMutation({
    mutationFn: (accountId: string) => reconnectInstagramAccount(brandId!, accountId),
    // A failed check still updates why the account does not work.
    onSettled: refresh,
  })
}

export function useDisconnectInstagram(brandId: string | null) {
  const refresh = useRefreshInstagramConnection(brandId)
  return useMutation({
    mutationFn: (accountId?: string) => disconnectInstagram(brandId!, accountId),
    onSuccess: refresh,
  })
}

export function useRefreshInstagram(brandId: string | null) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (accountId?: string) => refreshInstagram(brandId!, accountId),
    onSuccess: () =>
      client.invalidateQueries({ queryKey: INSTAGRAM_QUERY_KEYS.integration(brandId) }),
  })
}
