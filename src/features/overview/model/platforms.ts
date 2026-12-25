import { facebookPostDetailPath, FACEBOOK_ROUTES } from '@/features/facebook'
import { instagramMediaDetailPath, INSTAGRAM_ROUTES } from '@/features/instagram'
import { PLATFORM_META as SHARED_META } from '@/features/social-accounts'
import { tiktokVideoDetailPath, TIKTOK_ROUTES } from '@/features/tiktok'
import type { OverviewContentItem, OverviewPlatform } from '../api'

type PlatformMeta = (typeof SHARED_META)[OverviewPlatform] & {
  path: string
  /** The filter of the platform screen that picks one account. */
  accountParam: string
  contentPath: (id: string) => string
}

/** How each platform is drawn and where its own screens are. */
export const PLATFORM_META: Record<OverviewPlatform, PlatformMeta> = {
  facebook: {
    ...SHARED_META.facebook,
    path: FACEBOOK_ROUTES.OVERVIEW,
    accountParam: 'pageId',
    contentPath: facebookPostDetailPath,
  },
  instagram: {
    ...SHARED_META.instagram,
    path: INSTAGRAM_ROUTES.OVERVIEW,
    accountParam: 'accountId',
    contentPath: instagramMediaDetailPath,
  },
  tiktok: {
    ...SHARED_META.tiktok,
    path: TIKTOK_ROUTES.OVERVIEW,
    accountParam: 'accountId',
    contentPath: tiktokVideoDetailPath,
  },
}

/** The platform screen for one account, on the period shown. */
export function accountPath(
  platform: OverviewPlatform,
  id: string,
  period?: Record<string, string>,
): string {
  const meta = PLATFORM_META[platform]
  const params = new URLSearchParams({ ...(period ?? {}), [meta.accountParam]: id })
  return `${meta.path}?${params}`
}

export function contentPath(item: Pick<OverviewContentItem, 'platform' | 'id'>): string {
  return PLATFORM_META[item.platform].contentPath(item.id)
}
