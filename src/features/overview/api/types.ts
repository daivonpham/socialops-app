import { PLATFORMS, type Platform } from '@/features/social-accounts'

export const OVERVIEW_PLATFORMS = PLATFORMS
export type OverviewPlatform = Platform

export type OverviewRange = '7d' | '28d' | '30d' | '60d' | '90d'

export type OverviewQuery = {
  range: OverviewRange
  since?: string
  until?: string
  compare: string
}

type PlatformSplit = Record<OverviewPlatform, number>

export type OverviewKpi = {
  value: number
  previous: number
  /** Percent against the previous period; null when it had none or comparison is off. */
  change: number | null
  byPlatform: PlatformSplit
}

export type OverviewKpiKey =
  'views' | 'engagements' | 'engagementRate' | 'followers' | 'netFollowers' | 'posts'

/** Daily values of each platform, and the Brand total of the same days one period earlier. */
export type OverviewPlatformSeries = Record<OverviewPlatform, number[]> & { previous: number[] }

export type OverviewPlatformRow = {
  platform: OverviewPlatform
  accounts: number
  views: number
  viewsChange: number | null
  engagements: number
  engagementsChange: number | null
  engagementRate: number
  followers: number
  netFollowers: number
  posts: number
  viewsPerPost: number
  engagementsPerPost: number
  /** In percent of the Brand. */
  share: { posts: number; views: number; engagements: number }
}

export type OverviewAccountRow = {
  platform: OverviewPlatform
  /** The Facebook Page ID, or the account ID on the other networks. */
  id: string
  name: string
  avatarUrl?: string
  followers: number
  netFollowers: number
  views: number
  viewsChange: number | null
  engagements: number
  engagementRate: number
  posts: number
  viewsSeries: number[]
}

export type OverviewHealth =
  'connected' | 'token_expiring' | 'permission_missing' | 'reconnect_required'
export type OverviewSync = 'ok' | 'syncing' | 'stale' | 'failed' | 'paused'

export type OverviewConnection = {
  platform: OverviewPlatform
  id: string
  name: string
  avatarUrl?: string
  health: OverviewHealth
  sync: OverviewSync
  lastSyncedAt: string | null
  errorCode: string | null
}

export type OverviewSummaryDto = {
  period: { since: string; until: string; days: number; timeZone: string }
  kpis: Record<OverviewKpiKey, OverviewKpi>
  trend: {
    labels: string[]
    views: OverviewPlatformSeries
    engagements: OverviewPlatformSeries
  }
  platforms: OverviewPlatformRow[]
  accounts: OverviewAccountRow[]
  connections: OverviewConnection[]
  /** The first day each platform has figures for. */
  dataSince: Record<OverviewPlatform, string | null>
}

export type OverviewContentItem = {
  platform: OverviewPlatform
  /** The post's own ID on its network. */
  id: string
  accountId: string
  accountName: string
  text: string
  /**
   * `reel`, `video`, `photo`, `text` or `link` on Facebook; `video` or `photo` on TikTok;
   * `reel`, `carousel`, `photo` or `video` on Instagram.
   */
  format: string
  thumbnailUrl?: string
  url?: string
  createdAt: string
  views: number
  engagements: number
  engagementRate: number
}

export type OverviewPostingSlot = { day: number; slot: number }

export type OverviewDetailsDto = {
  topContent: Record<'engagementRate' | 'views' | 'engagements', OverviewContentItem[]>
  postingTimes: {
    /** `day` 0 = Monday … 6 = Sunday; `slot` 0–11 covers two hours each. */
    cells: Array<OverviewPostingSlot & { posts: number; engagementRate: number }>
    best: OverviewPostingSlot | null
    bestByPlatform: Record<OverviewPlatform, OverviewPostingSlot | null>
  }
  formats: Array<{
    platform: OverviewPlatform
    format: string
    posts: number
    averageViews: number
    averageEngagements: number
    engagementRate: number
  }>
}
