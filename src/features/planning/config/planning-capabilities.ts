import { isPlatform } from '@/features/social-accounts'
import type { PlanningPlatform } from '../api'

/**
 * Every platform can be planned. Whether TikTok and Instagram posts actually go out is the API's
 * call; it answers with `TIKTOK_PUBLISHING_DISABLED` or `INSTAGRAM_PUBLISH_DISABLED` while they do
 * not, and drafts can always be saved.
 */
export function canPublishOnPlatform(platform: PlanningPlatform): boolean {
  return isPlatform(platform)
}
