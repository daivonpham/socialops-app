import { IconFacebook, IconTikTok } from '@/shared/ui'
import type { OverviewPlatform } from '../api'
import { PLATFORM_META } from '../model/platforms'

/** The platform's logo in its own color. */
export function PlatformIcon({
  platform,
  className = 'text-icon-sm',
  label,
}: {
  platform: OverviewPlatform
  className?: string
  /** Read out instead of hiding the icon, when nothing else names the platform. */
  label?: string
}) {
  const Icon = platform === 'facebook' ? IconFacebook : IconTikTok
  return (
    <Icon
      className={`shrink-0 ${PLATFORM_META[platform].textClassName} ${className}`}
      aria-hidden={label ? undefined : true}
      aria-label={label}
      role={label ? 'img' : undefined}
    />
  )
}
