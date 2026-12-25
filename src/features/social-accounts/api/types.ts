export const PLATFORMS = ['facebook', 'instagram', 'tiktok'] as const
export type Platform = (typeof PLATFORMS)[number]

/** Connected-account counts per platform for one brand. */
export type SocialAccountCounts = Record<Platform, number> & {
  /** Whether this Workspace may connect Instagram yet. */
  instagramAvailable: boolean
}
