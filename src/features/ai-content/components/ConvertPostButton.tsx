import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { PLATFORM_META, PLATFORMS } from '@/features/social-accounts'
import { Button, IconRefresh, Popover, Tabs } from '@/shared/ui'
import type { AiAvailability, AiGeneration, AiPlatform } from '../api'
import { PageCheckList } from './PageCheckList'
import { PlatformMark } from './ComposerTargets'

/**
 * "Take it to another network": pick where, and the AI writes the message again for those
 * accounts beside this post. What it costs is said before it runs.
 */
export function ConvertPostButton({
  turn,
  pages,
  disabled,
  onConvert,
}: {
  turn: AiGeneration
  pages: AiAvailability['pages']
  disabled: boolean
  onConvert: (platform: AiPlatform, pageIds: string[]) => void
}) {
  const { t } = useTranslation('aiContent')
  const [open, setOpen] = useState(false)
  const [picked, setPicked] = useState<{ platform: AiPlatform; ids: string[] } | null>(null)
  const networks = PLATFORMS.filter(
    (platform) => platform !== turn.platform && pages.some((page) => page.platform === platform),
  )
  const first = networks[0]
  if (!first) return null
  const accountsOf = (platform: AiPlatform) => pages.filter((page) => page.platform === platform)
  // One account of a network is simply used.
  const start = (platform: AiPlatform) => {
    const accounts = accountsOf(platform)
    return { platform, ids: accounts.length === 1 ? [accounts[0]!.id] : [] }
  }
  const choice = picked && networks.includes(picked.platform) ? picked : start(first)

  return (
    <Popover
      placement="bottomLeft"
      open={open && !disabled}
      onOpenChange={setOpen}
      content={
        <div className="grid w-[300px] max-w-[calc(100vw-32px)] gap-3 p-2">
          <p className="text-label-md text-text-primary">{t('convert.title')}</p>
          {networks.length > 1 ? (
            <Tabs
              value={choice.platform}
              ariaLabel={t('convert.network')}
              onChange={(platform) => setPicked(start(platform))}
              options={networks.map((platform) => ({
                value: platform,
                label: (
                  <span className="flex items-center gap-2">
                    <PlatformMark platform={platform} />
                    {PLATFORM_META[platform].name}
                  </span>
                ),
              }))}
            />
          ) : null}
          <PageCheckList
            pages={accountsOf(choice.platform)}
            value={choice.ids}
            onChange={(ids) => setPicked({ platform: choice.platform, ids })}
            hoverClassName="hover:bg-bg-surface-muted"
          />
          <p className="text-caption text-text-tertiary">{t('convert.cost')}</p>
          <div className="flex justify-end">
            <Button
              size="sm"
              variant="primary"
              disabled={disabled || choice.ids.length === 0}
              onClick={() => {
                setOpen(false)
                onConvert(choice.platform, choice.ids)
              }}
            >
              {t('convert.confirm', { platform: PLATFORM_META[choice.platform].name })}
            </Button>
          </div>
        </div>
      }
    >
      <Button size="sm" disabled={disabled} icon={<IconRefresh aria-hidden />}>
        {t('convert.open')}
      </Button>
    </Popover>
  )
}
