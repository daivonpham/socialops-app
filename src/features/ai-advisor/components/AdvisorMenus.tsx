import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useApiErrorMessage } from '@/shared/hooks'
import {
  IconChat,
  IconChevronDown,
  IconEdit,
  IconMore,
  IconPin,
  IconPinOff,
  IconSearch,
  IconTrash,
  SectionError,
  Spin,
  useToast,
} from '@/shared/ui'
import {
  useAdvisorConversations,
  useDeleteAdvisorConversation,
  useUpdateAdvisorConversation,
  type AdvisorConversationSummary,
} from '../api'

/**
 * A small menu drawn inside the panel itself, so it also works in the pop-out window, where
 * menus rendered into the page would open in the wrong window.
 */
function Popup({
  trigger,
  children,
  width = 240,
}: {
  trigger: (props: { open: boolean; toggle: () => void }) => ReactNode
  children: (close: () => void) => ReactNode
  width?: number
}) {
  const [open, setOpen] = useState(false)
  const [above, setAbove] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  // Opens upwards when the list it sits in has no room below, so it is never cut off.
  useLayoutEffect(() => {
    if (!open) return setAbove(false)
    const element = menu.current
    if (!element) return
    let clip: HTMLElement | null = element.parentElement
    while (clip && !/(auto|scroll|hidden)/.test(getComputedStyle(clip).overflowY))
      clip = clip.parentElement
    const bottom = clip?.getBoundingClientRect().bottom ?? window.innerHeight
    const room = box.current?.getBoundingClientRect().top ?? 0
    setAbove(element.getBoundingClientRect().bottom > bottom && room > element.offsetHeight)
  }, [open])
  useEffect(() => {
    if (!open) return
    const owner = box.current?.ownerDocument ?? document
    const onDown = (event: MouseEvent) => {
      if (!box.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    owner.addEventListener('mousedown', onDown)
    owner.addEventListener('keydown', onKey)
    return () => {
      owner.removeEventListener('mousedown', onDown)
      owner.removeEventListener('keydown', onKey)
    }
  }, [open])
  return (
    <div ref={box} className="relative shrink-0">
      {trigger({ open, toggle: () => setOpen((value) => !value) })}
      {open ? (
        <div
          ref={menu}
          role="menu"
          style={{ width }}
          className={`absolute end-0 z-dropdown ${above ? 'bottom-full mb-1' : 'top-full mt-1'} grid overflow-hidden rounded-lg border border-border-subtle bg-bg-surface p-1 shadow-lg`}
        >
          {children(() => setOpen(false))}
        </div>
      ) : null}
    </div>
  )
}

const ROW =
  'flex w-full items-center gap-2 rounded-md px-2 py-[6px] text-start text-body-sm text-text-secondary hover:bg-bg-surface-subtle focus-visible:focus-ring'

/** The chat's title in the header: shows or hides the list of chats in the panel. */
export function AdvisorChatTitle({
  title,
  listOpen,
  onToggle,
}: {
  title: string
  listOpen: boolean
  onToggle: () => void
}) {
  const { t } = useTranslation('aiAdvisor')
  return (
    <button
      type="button"
      aria-expanded={listOpen}
      title={t('panel.chats')}
      onClick={onToggle}
      className={`flex max-w-full min-w-0 items-center gap-1 rounded-md px-2 py-1 text-label-md text-text-primary focus-visible:focus-ring ${listOpen ? 'bg-bg-surface-muted' : 'hover:bg-bg-surface-subtle'}`}
    >
      <span className="truncate">{title}</span>
      <IconChevronDown
        aria-hidden
        className={`shrink-0 text-icon-sm text-text-tertiary transition-transform ${listOpen ? 'rotate-180' : ''}`}
      />
    </button>
  )
}

/** ⋮ on a chat: pin, rename or delete it. Renaming and deleting open below the choices. */
export function AdvisorChatActions({
  brandId,
  chat,
  onDeleted,
  compact = false,
}: {
  brandId: string
  chat: { id: string; title: string; pinnedAt: string | null }
  onDeleted: () => void
  /** The smaller button of a row in the list. */
  compact?: boolean
}) {
  const { t } = useTranslation('aiAdvisor')
  const errorMessage = useApiErrorMessage('aiAdvisor')
  const toast = useToast()
  const update = useUpdateAdvisorConversation(brandId)
  const remove = useDeleteAdvisorConversation(brandId)
  const [step, setStep] = useState<'rename' | 'delete' | null>(null)
  const [title, setTitle] = useState(chat.title)

  const save = (changes: { title?: string; pinned?: boolean }, close: () => void) =>
    update.mutate(
      { id: chat.id, ...changes },
      {
        onSuccess: close,
        onError: (error) => toast.error({ title: errorMessage(error, t('panel.saveError')) }),
      },
    )

  return (
    <Popup
      width={260}
      trigger={({ open, toggle }) => (
        <button
          type="button"
          aria-haspopup="menu"
          aria-expanded={open}
          aria-label={t('panel.moreFor', { title: chat.title })}
          title={t('panel.more')}
          onClick={(event) => {
            event.stopPropagation()
            setStep(null)
            setTitle(chat.title)
            toggle()
          }}
          className={`inline-flex shrink-0 items-center justify-center rounded-md text-text-tertiary hover:bg-bg-surface-muted hover:text-text-secondary focus-visible:focus-ring ${compact ? 'size-[28px] text-icon-sm' : 'size-8 text-icon-md'}`}
        >
          <IconMore />
        </button>
      )}
    >
      {(close) => (
        <>
          <button
            type="button"
            role="menuitem"
            className={ROW}
            onClick={() => save({ pinned: !chat.pinnedAt }, close)}
          >
            {chat.pinnedAt ? <IconPinOff aria-hidden /> : <IconPin aria-hidden />}
            {t(chat.pinnedAt ? 'panel.unpin' : 'panel.pin')}
          </button>
          <button
            type="button"
            role="menuitem"
            aria-expanded={step === 'rename'}
            className={`${ROW} ${step === 'rename' ? 'bg-bg-surface-subtle' : ''}`}
            onClick={() => setStep(step === 'rename' ? null : 'rename')}
          >
            <IconEdit aria-hidden />
            {t('panel.rename')}
          </button>
          <button
            type="button"
            role="menuitem"
            aria-expanded={step === 'delete'}
            className={`${ROW} text-error-700 ${step === 'delete' ? 'bg-error-50' : 'hover:bg-error-50'}`}
            onClick={() => setStep(step === 'delete' ? null : 'delete')}
          >
            <IconTrash aria-hidden />
            {t('panel.delete')}
          </button>

          {step === 'rename' ? (
            <form
              className="mt-1 grid gap-2 border-t border-border-subtle px-2 pt-3 pb-2"
              onSubmit={(event) => {
                event.preventDefault()
                if (title.trim()) save({ title: title.trim() }, close)
              }}
            >
              <input
                autoFocus
                aria-label={t('panel.renameTitle')}
                value={title}
                maxLength={120}
                onChange={(event) => setTitle(event.target.value)}
                className="h-8 w-full rounded-md border border-border px-2 text-body-sm text-text-primary outline-none focus:border-ai-500"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setStep(null)}
                  className="h-8 rounded-md px-3 text-label-sm text-text-secondary hover:bg-bg-surface-subtle focus-visible:focus-ring"
                >
                  {t('panel.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={!title.trim() || update.isPending}
                  className="h-8 rounded-md bg-ai-600 px-3 text-label-sm text-text-inverse hover:bg-ai-700 focus-visible:focus-ring disabled:opacity-50"
                >
                  {t('panel.save')}
                </button>
              </div>
            </form>
          ) : null}

          {step === 'delete' ? (
            <div className="mt-1 grid gap-2 border-t border-border-subtle px-2 pt-3 pb-2">
              <p className="text-body-sm text-text-secondary">{t('panel.deleteDescription')}</p>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setStep(null)}
                  className="h-8 rounded-md px-3 text-label-sm text-text-secondary hover:bg-bg-surface-subtle focus-visible:focus-ring"
                >
                  {t('panel.cancel')}
                </button>
                <button
                  type="button"
                  disabled={remove.isPending}
                  onClick={() =>
                    remove.mutate(chat.id, {
                      onSuccess: () => {
                        close()
                        onDeleted()
                      },
                      onError: (error) =>
                        toast.error({ title: errorMessage(error, t('panel.deleteError')) }),
                    })
                  }
                  className="h-8 rounded-md bg-error-600 px-3 text-label-sm text-text-inverse hover:bg-error-700 focus-visible:focus-ring disabled:opacity-50"
                >
                  {t('panel.deleteConfirm')}
                </button>
              </div>
            </div>
          ) : null}
        </>
      )}
    </Popup>
  )
}

function useShortTime() {
  const { i18n } = useTranslation()
  return useMemo(() => {
    const time = new Intl.DateTimeFormat(i18n.language, { hour: '2-digit', minute: '2-digit' })
    const day = new Intl.DateTimeFormat(i18n.language, { day: 'numeric', month: 'short' })
    return (value: string) => {
      const date = new Date(value)
      return date.toDateString() === new Date().toDateString()
        ? time.format(date)
        : day.format(date)
    }
  }, [i18n.language])
}

/** The person's advisor chats on this Brand, filling the panel: search, open, pin, rename, delete. */
export function AdvisorChatListView({
  brandId,
  current,
  onSelect,
  onDeleted,
}: {
  brandId: string
  current: string | null
  onSelect: (id: string) => void
  onDeleted: (id: string) => void
}) {
  const { t } = useTranslation('aiAdvisor')
  const errorMessage = useApiErrorMessage('aiAdvisor')
  const chats = useAdvisorConversations(brandId)
  const [query, setQuery] = useState('')
  const shortTime = useShortTime()

  const groups = useMemo(() => {
    const words = query.trim().toLowerCase()
    const found = (chats.data ?? []).filter((chat) => chat.title.toLowerCase().includes(words))
    return [
      { key: 'pinned', items: found.filter((chat) => chat.pinnedAt) },
      { key: 'recent', items: found.filter((chat) => !chat.pinnedAt) },
    ].filter((group) => group.items.length)
  }, [chats.data, query])

  const row = (chat: AdvisorConversationSummary) => (
    // The row whose menu is open sits above the rows after it, so they never cover the menu.
    <li key={chat.id} className="group relative min-w-0 has-[[role=menu]]:z-dropdown">
      <button
        type="button"
        onClick={() => onSelect(chat.id)}
        title={chat.title}
        aria-current={chat.id === current ? 'true' : undefined}
        className={`flex w-full items-center gap-3 rounded-lg py-2 ps-3 pe-3 text-start text-body-sm focus-visible:focus-ring ${chat.id === current ? 'bg-ai-100 text-ai-700' : 'text-text-primary hover:bg-bg-surface-subtle'}`}
      >
        <IconChat aria-hidden className="shrink-0 text-icon-sm text-text-tertiary" />
        <span className="min-w-0 flex-1 truncate">{chat.title}</span>
        {chat.pending ? (
          <Spin size="sm" tone="ai" />
        ) : (
          <span className="shrink-0 text-caption text-text-tertiary group-focus-within:invisible group-hover:invisible group-has-[[role=menu]]:invisible">
            {shortTime(chat.lastActivityAt)}
          </span>
        )}
      </button>
      <div className="absolute end-2 top-1/2 -translate-y-1/2 opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 group-has-[[role=menu]]:opacity-100 [@media(hover:none)]:opacity-100">
        <AdvisorChatActions
          compact
          brandId={brandId}
          chat={chat}
          onDeleted={() => onDeleted(chat.id)}
        />
      </div>
    </li>
  )

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="px-3 pt-3 pb-2">
        <label className="flex h-10 items-center gap-2 rounded-lg border border-border-subtle bg-bg-surface-subtle px-3 focus-within:border-ai-500">
          <IconSearch aria-hidden className="shrink-0 text-icon-sm text-text-tertiary" />
          <input
            autoFocus
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t('panel.search')}
            aria-label={t('panel.search')}
            className="min-w-0 flex-1 bg-transparent text-body-sm text-text-primary outline-none placeholder:text-text-tertiary"
          />
        </label>
      </div>
      <div className="app-scrollbar min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-2 pb-3">
        {chats.isPending ? (
          <div className="flex justify-center py-8">
            <Spin tone="ai" />
          </div>
        ) : chats.isError ? (
          <SectionError
            title={errorMessage(chats.error, t('errors.loadChats'))}
            retryLabel={t('turn.retry')}
            onRetry={() => void chats.refetch()}
          />
        ) : groups.length ? (
          groups.map((group) => (
            <section key={group.key} className="mt-1 first:mt-0">
              <h3 className="px-3 pt-2 pb-1 text-label-sm text-text-tertiary">
                {group.key === 'pinned' ? t('panel.groups.pinned') : t('panel.groups.recent')}
              </h3>
              <ul className="grid grid-cols-[minmax(0,1fr)] gap-[2px]">{group.items.map(row)}</ul>
            </section>
          ))
        ) : (
          <p className="px-3 py-8 text-center text-body-sm text-text-tertiary">
            {query.trim() ? t('panel.noMatch') : t('panel.noChats')}
          </p>
        )}
      </div>
    </div>
  )
}
