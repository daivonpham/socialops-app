import { facebookPostDetailPath, FACEBOOK_ROUTES } from '@/features/facebook'
import { tiktokVideoDetailPath, TIKTOK_ROUTES } from '@/features/tiktok'
import { color } from '@/shared/styles/tokens'
import type { OverviewContentItem, OverviewPlatform } from '../api'

/** How each platform is drawn and where its own screen is. */
export const PLATFORM_META: Record<
  OverviewPlatform,
  {
    color: string
    bgClassName: string
    textClassName: string
    path: string
    /** The filter of the platform screen that picks one account. */
    accountParam: string
  }
> = {
  facebook: {
    color: color.platform.facebook,
    bgClassName: 'bg-platform-facebook',
    textClassName: 'text-platform-facebook',
    path: FACEBOOK_ROUTES.OVERVIEW,
    accountParam: 'pageId',
  },
  tiktok: {
    color: color.platform.tiktok,
    bgClassName: 'bg-platform-tiktok',
    textClassName: 'text-platform-tiktok',
    path: TIKTOK_ROUTES.OVERVIEW,
    accountParam: 'accountId',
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
  return item.platform === 'facebook'
    ? facebookPostDetailPath(item.id)
    : tiktokVideoDetailPath(item.id)
}
