import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useApiErrorMessage } from '@/shared/hooks'
import { formatDateTime, formatNumber, resolveLocale } from '@/shared/i18n'
import {
  Button,
  Checkbox,
  IconFacebook,
  IconLock,
  IconTikTok,
  SectionError,
  Spin,
  useToast,
} from '@/shared/ui'
import { useKeepPlanItems, useMyPlanItems, type MyPlan, type PlanWorkspaceItem } from '../api'
import { keepInput, keptIds, planLimit, toggleKept, type KeptIds } from '../model/plan'

const CHANNEL_ICON = {
  facebook: <IconFacebook aria-hidden className="shrink-0 text-platform-facebook" />,
  tiktok: <IconTikTok aria-hidden className="shrink-0 text-platform-tiktok" />,
} as const

/**
 * What counts towards the plan, as a tree. Until the deadline the Owner ticks what stays open;
 * after it, the same tree shows what is locked.
 */
export function PlanKeepEditor({ mine }: { mine: MyPlan }) {
  const { t } = useTranslation('plans')
  const items = useMyPlanItems()
  if (items.isPending)
    return (
      <div className="flex justify-center py-8">
        <Spin />
      </div>
    )
  if (items.isError)
    return (
      <SectionError
        title={t('keep.loadError')}
        retryLabel={t('retry')}
        onRetry={() => void items.refetch()}
      />
    )
  return mine.state === 'grace' ? (
    <KeepForm mine={mine} workspaces={items.data} />
  ) : (
    <ItemTree workspaces={items.data} kept={keptIds(items.data)} />
  )
}

function KeepForm({ mine, workspaces }: { mine: MyPlan; workspaces: PlanWorkspaceItem[] }) {
  const { t, i18n } = useTranslation('plans')
  const locale = resolveLocale(i18n.language)
  const toast = useToast()
  const errorMessage = useApiErrorMessage('plans')
  const keep = useKeepPlanItems()
  // Null until something is ticked, so what the server holds shows through.
  const [draft, setDraft] = useState<KeptIds | null>(null)
  const kept = draft ?? keptIds(workspaces)
  const input = keepInput(workspaces, kept)
  const counts = [
    { key: 'workspaces' as const, chosen: input.workspaceIds.length },
    { key: 'brands' as const, chosen: input.brandIds.length },
    { key: 'channels' as const, chosen: input.channelIds.length },
  ].map((count) => {
    const limit = planLimit(mine.plan, count.key)
    return { ...count, limit, over: limit !== null && count.chosen > limit }
  })
  const over = counts.some((count) => count.over)

  return (
    <div className="grid gap-4">
      <div className="text-body-sm text-text-secondary">
        <p>
          {t('keep.description', {
            date: mine.enforceAt ? formatDateTime(mine.enforceAt, locale) : '',
          })}
        </p>
        <p className="mt-1 text-text-tertiary">{t('keep.fill')}</p>
      </div>
      <ItemTree
        workspaces={workspaces}
        kept={kept}
        onToggle={(id, on) => setDraft(toggleKept(workspaces, kept, id, on))}
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="grid gap-1">
          <ul className="flex flex-wrap gap-x-4 gap-y-1">
            {counts.map(({ key, chosen, limit, over: tooMany }) => (
              <li
                key={key}
                className={
                  'text-label-md tabular-nums ' +
                  (tooMany ? 'text-error-700' : 'text-text-secondary')
                }
              >
                {t(`items.${key}`)} {formatNumber(chosen, locale)}
                {limit === null ? null : `/${formatNumber(limit, locale)}`}
              </li>
            ))}
          </ul>
          {over ? <p className="text-caption text-error-700">{t('keep.over')}</p> : null}
        </div>
        <Button
          variant="primary"
          disabled={over || draft === null}
          loading={keep.isPending}
          onClick={() =>
            keep.mutate(input, {
              onSuccess: () => {
                setDraft(null)
                toast.success({ title: t('keep.saved') })
              },
              onError: (error) => toast.error({ title: errorMessage(error, t('keep.error')) }),
            })
          }
        >
          {t('keep.save')}
        </Button>
      </div>
    </div>
  )
}

function ItemTree({
  workspaces,
  kept,
  onToggle,
}: {
  workspaces: PlanWorkspaceItem[]
  kept: KeptIds
  /** Without it the tree is read only and marks what is locked. */
  onToggle?: (id: string, on: boolean) => void
}) {
  const { t } = useTranslation('plans')
  const row = (item: { id: string; name: string }, label: ReactNode) => (
    <ItemRow
      id={item.id}
      name={item.name}
      label={label}
      kept={kept.has(item.id)}
      onToggle={onToggle}
    />
  )
  return (
    <ul className="app-scrollbar grid max-h-[28rem] gap-3 overflow-y-auto">
      {workspaces.map((workspace) => (
        <li
          key={workspace.id}
          className="rounded-xl border border-border-subtle bg-bg-surface px-4 py-3"
        >
          {row(
            workspace,
            <span className="text-label-md text-text-primary">{workspace.name}</span>,
          )}
          {workspace.brands.length ? (
            <ul className="mt-1 ps-6">
              {workspace.brands.map((brand) => (
                <li key={brand.id}>
                  {row(brand, <span className="text-body-sm text-text-primary">{brand.name}</span>)}
                  {brand.channels.length ? (
                    <ul className="ps-6">
                      {brand.channels.map((channel) => (
                        <li key={channel.id}>
                          {row(
                            channel,
                            <span className="inline-flex min-w-0 items-center gap-2 text-body-sm text-text-secondary">
                              {CHANNEL_ICON[channel.provider]}
                              <span className="truncate">{channel.name}</span>
                            </span>,
                          )}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-1 ps-6 text-caption text-text-tertiary">{t('keep.empty')}</p>
          )}
        </li>
      ))}
    </ul>
  )
}

function ItemRow({
  id,
  name,
  label,
  kept,
  onToggle,
}: {
  id: string
  name: string
  label: ReactNode
  kept: boolean
  onToggle?: (id: string, on: boolean) => void
}) {
  const { t } = useTranslation('plans')
  if (onToggle)
    return (
      <label className="flex min-w-0 cursor-pointer items-center gap-2 py-1">
        <Checkbox
          checked={kept}
          aria-label={name}
          onChange={({ target }) => onToggle(id, target.checked)}
        />
        {label}
      </label>
    )
  return (
    <div className="flex min-w-0 items-center justify-between gap-3 py-1">
      <span className={'flex min-w-0 ' + (kept ? '' : 'opacity-60')}>{label}</span>
      {kept ? null : (
        <span className="inline-flex shrink-0 items-center gap-1 text-caption text-warning-700">
          <IconLock aria-hidden />
          {t('keep.locked')}
        </span>
      )}
    </div>
  )
}
