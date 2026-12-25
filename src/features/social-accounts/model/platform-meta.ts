import type { ComponentType, SVGProps } from 'react'
import { color } from '@/shared/styles/tokens'
import { IconFacebook, IconInstagram, IconTikTok, InstagramLogo } from '@/shared/ui'
import { PLATFORMS, type Platform, type SocialAccountCounts } from '../api/types'

/**
 * How each network is named and drawn everywhere in the app. A `Record`, so a network added to
 * `PLATFORMS` does not compile until it is filled in here.
 */
export const PLATFORM_META: Record<
  Platform,
  {
    /** A brand name, the same in every language. */
    name: string
    /** In the color of the text around it, for buttons and selected items. */
    Icon: ComponentType<SVGProps<SVGSVGElement>>
    /** In the network's own colors, with `textClassName`. */
    Logo: ComponentType<SVGProps<SVGSVGElement>>
    color: string
    textClassName: string
    bgClassName: string
  }
> = {
  facebook: {
    name: 'Facebook',
    Icon: IconFacebook,
    Logo: IconFacebook,
    color: color.platform.facebook,
    textClassName: 'text-platform-facebook',
    bgClassName: 'bg-platform-facebook',
  },
  instagram: {
    name: 'Instagram',
    Icon: IconInstagram,
    Logo: InstagramLogo,
    color: color.platform.instagram,
    textClassName: 'text-platform-instagram',
    bgClassName: 'bg-platform-instagram',
  },
  tiktok: {
    name: 'TikTok',
    Icon: IconTikTok,
    Logo: IconTikTok,
    color: color.platform.tiktok,
    textClassName: 'text-platform-tiktok',
    bgClassName: 'bg-platform-tiktok',
  },
}

export const isPlatform = (value: unknown): value is Platform =>
  PLATFORMS.some((platform) => platform === value)

/** Networks to offer: Instagram only once it is open to the Workspace, or already in use. */
export function availablePlatforms(counts: SocialAccountCounts | undefined): Platform[] {
  return PLATFORMS.filter(
    (platform) =>
      platform !== 'instagram' ||
      Boolean(counts && (counts.instagramAvailable || counts.instagram)),
  )
}

/** Connected accounts on every network; an API released before a network does not count it. */
export const totalAccounts = (counts: Partial<SocialAccountCounts> | undefined): number =>
  counts ? PLATFORMS.reduce((sum, platform) => sum + (counts[platform] ?? 0), 0) : 0
