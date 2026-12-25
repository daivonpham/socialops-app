import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  availablePlatforms,
  PLATFORM_META,
  PlatformIcon,
  useSocialAccountCounts,
} from '@/features/social-accounts'
import { hasPermission, usePermissions } from '@/shared/permissions'
import { useActiveBrand } from '@/shared/scope'
import { Button, Dropdown, IconPlusCircle } from '@/shared/ui'
import type { PlanningPlatform } from '../api'
import { PLANNING_ACCESS } from '../config/planning-access'
import { canPublishOnPlatform } from '../config/planning-capabilities'
import { getPlanningCreatePath } from '../config/planning.routes'
import type { PlanningAccount } from '../model'

export function CreatePostButton({
  accounts,
  platform,
  className,
}: {
  accounts: PlanningAccount[]
  platform: 'all' | PlanningPlatform
  /** Width from the toolbar it sits in, e.g. full width on a phone. */
  className?: string
}) {
  const { t } = useTranslation('planning')
  const navigate = useNavigate()
  const { granted } = usePermissions()
  const { brandId } = useActiveBrand()
  const counts = useSocialAccountCounts(brandId)
  const canCreatePost = hasPermission(granted, PLANNING_ACCESS.publish[0])

  const openComposer = (targetPlatform: PlanningPlatform) => {
    navigate(getPlanningCreatePath(targetPlatform))
  }

  const trigger = (
    <Button
      variant="primary"
      className={className}
      icon={<IconPlusCircle />}
      disabled={!canCreatePost || (platform !== 'all' && !canPublishOnPlatform(platform))}
      title={
        !canCreatePost
          ? t('create.noPermission')
          : platform !== 'all' && !canPublishOnPlatform(platform)
            ? t('create.platformUnavailable')
            : undefined
      }
      onClick={platform === 'all' ? undefined : () => openComposer(platform)}
    >
      {t('create.button')}
    </Button>
  )

  if (platform !== 'all') return trigger

  return (
    <Dropdown
      placement="bottomRight"
      items={availablePlatforms(counts.data).map((item) => ({
        key: item,
        label: PLATFORM_META[item].name,
        icon: <PlatformIcon platform={item} />,
        disabled:
          !canPublishOnPlatform(item) || !accounts.some((account) => account.platform === item),
      }))}
      onSelect={(key) => openComposer(key as PlanningPlatform)}
    >
      {trigger}
    </Dropdown>
  )
}
