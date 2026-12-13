import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Avatar, IconClose, IconFacebook, IconPlus, IconTikTok, Popover } from '@/shared/ui'
import type { AiAvailability, AiPlatform } from '../api'
import { PageCheckList } from './PageCheckList'

type Pages = AiAvailability['pages']
const PLATFORMS: AiPlatform[] = ['facebook', 'tiktok']

export function PlatformMark({
  platform,
  className = '',
}: {
  platform: AiPlatform
  className?: string
}) {
  const Icon = platform === 'tiktok' ? IconTikTok : IconFacebook
  return (
    <Icon
      aria-hidden
      className={
        (platform === 'tiktok' ? 'text-text-primary ' : 'text-platform-facebook ') +
        'shrink-0 ' +
        className
      }
    />
  )
}

/**
 * The accounts a request posts to, as chips over the composer, with + to add more. The list under
 * + groups accounts by network; accounts of several networks may be chosen together, and the AI
 * then makes a post for each network.
 */
export function ComposerTargets({
  pages,
  value,
  onChange,
  open: controlledOpen,
  onOpenChange,
  disabled = false,
}: {
  /** Every account AI may post to, of every network. */
  pages: Pages
  value: string[]
  onChange: (pageIds: string[]) => void
  open?: boolean
  onOpenChange?: (open: boolean) => void
  disabled?: boolean
}) {
  const { t } = useTranslation('aiContent')
  const [ownOpen, setOwnOpen] = useState(false)
  const open = controlledOpen ?? ownOpen
  const setOpen = (next: boolean) => {
    setOwnOpen(next)
    onOpenChange?.(next)
  }
  const selected = value.flatMap((id) => pages.find((page) => page.id === id) ?? [])
  // One account in all: it is simply used and cannot be taken away.
  const only = pages.length === 1
  const groups = PLATFORMS.map((network) => ({
    network,
    pages: pages.filter((page) => page.platform === network),
  })).filter((group) => group.pages.length)

  // Ticking in one network's list keeps what is chosen in the others.
  const pick = (network: AiPlatform, ids: string[]) =>
    onChange([
      ...value.filter((id) => pages.find((page) => page.id === id)?.platform !== network),
      ...ids,
    ])

  const list = (
    <div className="grid w-[300px] max-w-[calc(100vw-32px)] gap-3 p-1">
      {groups.map((group) => (
        <section key={group.network} className="grid gap-1">
          <h4 className="flex items-center gap-2 px-2 text-label-sm text-text-tertiary">
            <PlatformMark platform={group.network} />
            {t(`targets.platform.${group.network}`)}
          </h4>
          <PageCheckList
            pages={group.pages}
            value={value.filter((id) => group.pages.some((page) => page.id === id))}
            onChange={(ids) => pick(group.network, ids)}
            hoverClassName="hover:bg-bg-surface-subtle"
          />
        </section>
      ))}
      {groups.length > 1 ? (
        <p className="px-2 text-caption text-text-tertiary">{t('targets.mixedHint')}</p>
      ) : null}
    </div>
  )

  return (
    <div
      role="group"
      aria-label={t('targets.label')}
      className="mb-2 flex flex-wrap items-center gap-2"
    >
      {selected.map((page) => (
        <span
          key={page.id}
          className="inline-flex h-8 max-w-[240px] items-center gap-2 rounded-pill border border-border-subtle bg-bg-surface-subtle ps-1 pe-2"
        >
          <span className="relative shrink-0">
            <Avatar
              name={page.name}
              src={page.avatarUrl}
              size="xs"
              fallbackClassName="text-caption"
            />
            <span className="absolute -end-1 -bottom-1 flex size-[14px] items-center justify-center rounded-full bg-bg-surface text-caption">
              <PlatformMark platform={page.platform} />
            </span>
          </span>
          <span className="min-w-0 truncate text-label-sm text-text-primary">{page.name}</span>
          {only || disabled ? null : (
            <button
              type="button"
              aria-label={t('targets.remove', { name: page.name })}
              onClick={() => onChange(value.filter((id) => id !== page.id))}
              className="flex size-5 shrink-0 items-center justify-center rounded-full text-caption text-text-tertiary transition-colors hover:bg-bg-surface hover:text-text-primary focus-visible:focus-ring"
            >
              <IconClose aria-hidden />
            </button>
          )}
        </span>
      ))}
      {only ? null : (
        <Popover
          open={open && !disabled}
          onOpenChange={setOpen}
          placement="bottomLeft"
          content={list}
        >
          {selected.length ? (
            <button
              type="button"
              aria-label={t('targets.add')}
              title={t('targets.add')}
              disabled={disabled}
              className="flex size-8 items-center justify-center rounded-pill border border-dashed border-ai-300 text-icon-sm text-ai-600 transition-colors hover:border-ai-500 hover:bg-ai-50 focus-visible:focus-ring disabled:cursor-not-allowed disabled:opacity-50"
            >
              <IconPlus aria-hidden />
            </button>
          ) : (
            <button
              type="button"
              disabled={disabled}
              className="inline-flex h-8 items-center gap-2 rounded-pill border border-dashed border-ai-300 px-3 text-label-sm text-ai-700 transition-colors hover:border-ai-500 hover:bg-ai-50 focus-visible:focus-ring disabled:cursor-not-allowed disabled:opacity-50"
            >
              <IconPlus aria-hidden className="text-icon-sm" />
              {t('targets.pick')}
            </button>
          )}
        </Popover>
      )}
    </div>
  )
}
