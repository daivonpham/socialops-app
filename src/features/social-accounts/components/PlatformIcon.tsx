import type { Platform } from '../api/types'
import { PLATFORM_META } from '../model/platform-meta'

/** The network's logo in its own color. */
export function PlatformIcon({
  platform,
  className = 'text-icon-sm',
  label,
}: {
  platform: Platform
  className?: string
  /** Read out instead of hiding the icon, when nothing else names the network. */
  label?: string
}) {
  const { Logo, textClassName } = PLATFORM_META[platform]
  return (
    <Logo
      className={`shrink-0 ${textClassName} ${className}`}
      aria-hidden={label ? undefined : true}
      aria-label={label}
      role={label ? 'img' : undefined}
    />
  )
}
