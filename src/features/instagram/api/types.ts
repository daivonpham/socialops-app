export type InstagramAccountHealth =
  'connected' | 'token_expiring' | 'permission_missing' | 'reconnect_required'

/** Why an account stopped working, when it is more than an expired login. */
export type InstagramAccountIssue = 'not_shared' | 'scope_missing' | 'not_professional'

export type InstagramSyncDto = {
  status: 'pending' | 'syncing' | 'idle' | 'failed' | 'paused'
  lastSyncedAt: string | null
  historyStartAt: string | null
  lastErrorCode: string | null
}

export type InstagramAccountDto = {
  id: string
  providerAccountId: string
  name: string
  username: string
  avatarUrl?: string
  followersCount?: number
  mediaCount?: number
  status: string
  health: InstagramAccountHealth
  issue: InstagramAccountIssue | null
  reconnectBy: string | null
  canPublish: boolean
  canReadInsights: boolean
  canComment: boolean
  connectedAt: string
  sync: InstagramSyncDto
}

export type InstagramIntegrationDto = {
  /** Whether this Workspace may connect Instagram yet. */
  available: boolean
  state: 'connected' | 'disconnected'
  accounts: InstagramAccountDto[]
  publishingEnabled: boolean
}

export type InstagramOptionState =
  'available' | 'view_only' | 'connected' | 'scope_missing' | 'not_professional'

/** One Instagram account the login shared, and whether it can be connected. */
export type InstagramAccountOptionDto = {
  state: InstagramOptionState
  accountId: string
  username: string
  name?: string
  avatarUrl?: string
  followersCount?: number
}

export type InstagramPublishingLimitDto = {
  accountId: string
  used: number | null
  total: number | null
}

export type InstagramRange = '7d' | '28d' | '30d' | '60d' | '90d'

export type InstagramQuery = {
  accountId: string
  range: InstagramRange
  since?: string
  until?: string
  compare: string
}

export const INSTAGRAM_PRODUCT_TYPES = ['FEED', 'REELS', 'STORY'] as const
export type InstagramProductType = (typeof INSTAGRAM_PRODUCT_TYPES)[number]

type Figure = number | null
type Kpi = { value: Figure; previous: Figure; change: number | null; series: Figure[] }
type Series = { current: Figure[]; previous: Figure[] }

export type InstagramDashboardPostDto = {
  id: string
  accountId: string
  accountName: string
  productType: InstagramProductType
  caption: string
  thumbnailUrl?: string
  permalink?: string
  createdAt: string
  views: Figure
  viewers: Figure
  interactions: Figure
  engagementRate: Figure
}

/** Null is a figure Meta did not give, never zero. */
export type InstagramDashboardDto = {
  period: { since: string; until: string; days: number; timeZone: string }
  historyStartAt: string | null
  kpis: Record<
    | 'views'
    | 'viewers'
    | 'interactions'
    | 'engagementRate'
    | 'followers'
    | 'netFollowers'
    | 'posts'
    | 'profileViews',
    Kpi
  >
  trend: { labels: string[]; views: Series; viewers: Series; interactions: Series }
  interactions: Record<'likes' | 'comments' | 'saves' | 'shares', Figure>
  postingTimes: {
    cells: Array<{ day: number; slot: number; posts: number; engagementRate: Figure }>
    best: { day: number; slot: number } | null
  }
  formats: Array<{
    productType: InstagramProductType
    posts: number
    averageViews: Figure
    averageInteractions: Figure
    engagementRate: Figure
  }>
  accounts: Array<{
    accountId: string
    name: string
    username?: string
    avatarUrl?: string
    followers: Figure
    netFollowers: Figure
    views: Figure
    viewsChange: number | null
    viewers: Figure
    interactions: Figure
    engagementRate: Figure
    posts: number
    viewsSeries: Figure[]
  }>
  topPosts: Record<'views' | 'interactions' | 'engagementRate', InstagramDashboardPostDto[]>
}

export const INSTAGRAM_MEDIA_SORTS = [
  'createdTime',
  'views',
  'viewers',
  'interactions',
  'likes',
  'comments',
  'saves',
  'shares',
  'engagementRate',
] as const
export type InstagramMediaSort = (typeof INSTAGRAM_MEDIA_SORTS)[number]

export type InstagramMediaItemDto = InstagramDashboardPostDto & {
  accountUsername?: string
  accountAvatarUrl?: string
  mediaType: string
  mediaUrl?: string
  children: Array<{ type: string; url?: string; thumbnailUrl?: string }>
  /** When a Story stops showing and its figures stop changing. */
  expiresAt: string | null
  reach: Figure
  likes: Figure
  comments: Figure
  saves: Figure
  shares: Figure
}

export type InstagramMediaQuery = InstagramQuery & {
  type: 'all' | InstagramProductType
  search?: string
  sortBy: InstagramMediaSort
  sortOrder: 'asc' | 'desc'
  page: number
  limit: number
}

export type InstagramMediaListDto = {
  items: InstagramMediaItemDto[]
  total: number
  page: number
  limit: number
}

export type InstagramMediaDetailDto = {
  media: InstagramMediaItemDto
  /** Figures only some types have, by Meta's names: watch time, replies, profile visits… */
  details: Record<string, number>
  insightsSyncedAt: string | null
  lastSyncedAt: string
  removed: boolean
  /** The totals so far as of each day. */
  series: Array<{ date: string; views: Figure; viewers: Figure; interactions: Figure }>
  accountAverage: {
    posts: number
    views: Figure
    viewers: Figure
    interactions: Figure
  } | null
}
