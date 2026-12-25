import { useTranslation } from 'react-i18next'
import { formatNumber, resolveLocale } from '@/shared/i18n'
import { useActiveBrand } from '@/shared/scope'
import { Badge, Button, NavItem, Spin, Tooltip } from '@/shared/ui'
import { useSocialAccountCounts } from '../api'
import type { Platform } from '../api/types'
import { availablePlatforms, PLATFORM_META } from '../model/platform-meta'

export const PLATFORM_LABEL_KEY = {
  facebook: 'platforms.facebook',
  instagram: 'platforms.instagram',
  tiktok: 'platforms.tiktok',
} as const satisfies Record<Platform, string>

/**
 * Data-driven nav section: the platform list with counts is Brand-scoped DATA
 * from this feature, not route/menu config. The layout passes `getHref` so the
 * feature never hard-codes app paths.
 */
export function PlatformNavList({
  getHref,
  collapsed = false,
}: {
  getHref: (platform: Platform) => string
  collapsed?: boolean
}) {
  const { t, i18n } = useTranslation('socialAccounts')
  const { brandId } = useActiveBrand()
  const { data: counts, isPending, isError, isFetching, refetch } = useSocialAccountCounts(brandId)

  if (brandId !== null && isPending) {
    return (
      <div className="px-3 py-2">
        <Spin size="sm" />
      </div>
    )
  }

  if (brandId !== null && (isError || !counts)) {
    // design.md §21.5 — say what failed and offer a way out, not just a dead message.
    return (
      <div className="px-3 py-2">
        <p className="text-body-sm text-text-secondary">{t('navigation.loadError')}</p>
        <Button variant="link" size="sm" loading={isFetching} onClick={() => void refetch()}>
          {t('navigation.retry')}
        </Button>
      </div>
    )
  }

  return (
    <>
      {availablePlatforms(counts).map((platform) => {
        // Platform colors are contextual identifiers only (design.md §3.6): icons, never surfaces.
        const { Icon, Logo, textClassName } = PLATFORM_META[platform]
        const platformLabel = t(PLATFORM_LABEL_KEY[platform])
        const count = counts?.[platform] ?? 0
        const formattedCount = formatNumber(
          count,
          resolveLocale(i18n.resolvedLanguage ?? i18n.language),
        )
        return (
          <NavItem
            key={platform}
            to={getHref(platform)}
            icon={
              <>
                <Logo className={`${textClassName} group-hover:hidden`} />
                <Icon className="hidden text-text-inverse group-hover:block" />
              </>
            }
            activeIcon={<Icon className="text-text-inverse" />}
            activeClassName="bg-action-primary text-text-inverse hover:bg-action-primary-hover hover:text-text-inverse"
            collapsed={collapsed}
            tone="primary"
            label={platformLabel}
            badge={
              collapsed ? null : (
                <Tooltip
                  title={t('navigation.connectedAccounts', {
                    count,
                    formattedCount,
                    platform: platformLabel,
                  })}
                >
                  <Badge count={formattedCount} />
                </Tooltip>
              )
            }
          />
        )
      })}
    </>
  )
}
