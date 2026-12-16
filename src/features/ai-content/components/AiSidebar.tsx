import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Button,
  ConfirmDialog,
  Dropdown,
  IconChat,
  IconCheck,
  IconCompose,
  IconEllipsis,
  IconInfo,
  IconPanelLeftClose,
  IconPanelLeftOpen,
  IconPencil,
  IconPin,
  IconPinOff,
  IconSearch,
  IconSettingsOutline,
  IconTrash,
  Input,
  Tooltip,
  useToast,
} from '@/shared/ui'
import { useApiErrorMessage } from '@/shared/hooks'
import { matchesSearch } from '@/shared/lib/search'
import {
  useAiConversations,
  useDeleteAiConversation,
  useUpdateAiConversation,
  type AiAvailability,
  type AiConversationSummary,
} from '../api'
import { AiCreditsMeter, AiCreditsRail } from './AiCreditsMeter'
import { AiMark } from './AiMark'

type Pages = AiAvailability['pages']
/** Chats active this many days ago or later are "Recent"; older ones "Earlier". */
const RECENT_DAYS = 7
/** Chats shown as icons on the collapsed rail. */
const RAIL_CHATS = 6

const railButton =
  'flex size-[40px] items-center justify-center rounded-lg text-icon-md transition-colors hover:bg-bg-surface hover:text-ai-600 focus-visible:focus-ring'
const railNeutral = railButton + ' text-text-secondary'
const railAi = railButton + ' text-ai-600'

/** ⚙ at the foot of the column: the Brand profile. A dot asks for one. */
function SettingsButton({
  hasProfile,
  onOpen,
  className = 'size-[32px]',
}: {
  hasProfile: boolean
  onOpen: () => void
  /** Its size and surface, as the row around it needs. */
  className?: string
}) {
  const { t } = useTranslation('aiContent')
  return (
    <Tooltip title={t('settings.title')}>
      <button
        type="button"
        aria-label={hasProfile ? t('settings.title') : t('settings.titleNeedsProfile')}
        onClick={onOpen}
        className={`relative flex shrink-0 items-center justify-center rounded-lg text-icon-md text-text-secondary transition-colors hover:bg-bg-surface hover:text-ai-600 focus-visible:focus-ring ${className}`}
      >
        <IconSettingsOutline aria-hidden />
        {hasProfile ? null : (
          <span
            aria-hidden
            className="absolute end-[4px] top-[4px] size-2 rounded-full bg-ai-500"
          />
        )}
      </button>
    </Tooltip>
  )
}

/**
 * In place of the history while there is no chat yet: three steps to a first post, each ticked
 * once done, each taking the person where it is done.
 */
function GettingStarted({
  hasProfile,
  pagesPicked,
  soleAccount,
  historyDays,
  onProfile,
  onPages,
  onRequest,
}: {
  hasProfile: boolean
  pagesPicked: boolean
  /** With one account there is nothing to pick: it is simply the one posted to. */
  soleAccount: boolean
  historyDays: number
  onProfile: () => void
  onPages: () => void
  onRequest: () => void
}) {
  const { t } = useTranslation('aiContent')
  const steps = [
    { key: 'profile', done: hasProfile, onClick: onProfile },
    ...(soleAccount ? [] : [{ key: 'pages' as const, done: pagesPicked, onClick: onPages }]),
    { key: 'request', done: false, onClick: onRequest },
  ] as const
  return (
    <section aria-label={t('start.title')} className="flex flex-1 shrink-0 flex-col gap-3">
      <h4 className="px-2 text-label-sm tracking-[0.04em] text-text-tertiary uppercase">
        {t('start.title')}
      </h4>
      <ol className="grid gap-2">
        {steps.map((step, index) => (
          <li key={step.key}>
            <button
              type="button"
              onClick={step.onClick}
              className="flex w-full items-start gap-3 rounded-xl border border-border-subtle bg-bg-surface/80 p-3 text-start shadow-xs transition-colors hover:border-ai-300 hover:bg-bg-surface focus-visible:focus-ring"
            >
              <span
                aria-hidden
                className={
                  'mt-[2px] flex size-5 shrink-0 items-center justify-center rounded-full text-caption ' +
                  (step.done
                    ? 'bg-ai-500 text-text-inverse'
                    : 'border border-ai-300 bg-bg-surface text-ai-600')
                }
              >
                {step.done ? <IconCheck /> : index + 1}
              </span>
              <span className="min-w-0 flex-1">
                <span
                  className={
                    'block text-label-md ' +
                    (step.done ? 'text-text-tertiary' : 'text-text-primary')
                  }
                >
                  {t(`start.${step.key}`)}
                  {step.done ? <span className="sr-only"> ({t('start.done')})</span> : null}
                </span>
                <span className="block text-caption text-text-tertiary">
                  {t(`start.${step.key}Hint`)}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ol>
      <p className="px-2 text-caption text-text-tertiary">
        {t('start.kept', { count: historyDays })}
      </p>
    </section>
  )
}

/** A small icon button beside the history heading, named by its tooltip. */
function HeadingButton({
  label,
  pressed,
  onClick,
  children,
}: {
  label: string
  pressed?: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <Tooltip title={label}>
      <button
        type="button"
        aria-label={label}
        aria-pressed={pressed}
        // Keeps the focus where it is, so the search box is not left (and folded) before the
        // click that closes it lands.
        onMouseDown={(event) => event.preventDefault()}
        onClick={onClick}
        className={
          'flex size-[28px] shrink-0 items-center justify-center rounded-lg text-icon-sm transition-colors hover:bg-bg-surface hover:text-ai-600 focus-visible:focus-ring ' +
          (pressed ? 'bg-bg-surface text-ai-600' : 'text-text-secondary')
        }
      >
        {children}
      </button>
    </Tooltip>
  )
}

/** Search and "New chat" as icons, beside the history heading. */
function HistoryTools({
  searching,
  onSearch,
  onNew,
}: {
  searching: boolean
  onSearch: () => void
  onNew: () => void
}) {
  const { t } = useTranslation('aiContent')
  return (
    <div className="flex shrink-0 items-center gap-1">
      <HeadingButton label={t('history.search')} pressed={searching} onClick={onSearch}>
        <IconSearch aria-hidden />
      </HeadingButton>
      <HeadingButton label={t('history.new')} onClick={onNew}>
        {/* The pen sticks out above the square, so the box centre sits high; down 1px to
            line the square up with the heading's capitals. */}
        <IconCompose aria-hidden className="translate-y-px" />
      </HeadingButton>
    </div>
  )
}

/** Three hopping dots: the AI is still answering in this chat. */
function PendingDots() {
  const { t } = useTranslation('aiContent')
  return (
    <span
      role="status"
      aria-label={t('history.pending')}
      title={t('history.pending')}
      className="flex h-[28px] items-center gap-[3px] px-2"
    >
      <span aria-hidden className="ai-typing-dot" />
      <span aria-hidden className="ai-typing-dot" />
      <span aria-hidden className="ai-typing-dot" />
    </span>
  )
}

/**
 * A long name is cut and fades out at the end; it fades sooner where the row's button sits,
 * which on a computer shows on hover or focus only. Written out whole for Tailwind to find.
 */
const TITLE_FADE_BEFORE_BUTTON =
  '[mask-image:linear-gradient(to_right,black_calc(100%-52px),transparent_calc(100%-28px))]'
const TITLE_FADE_ON_HOVER =
  '[mask-image:linear-gradient(to_right,black_calc(100%-52px),transparent_calc(100%-28px))] md:[mask-image:linear-gradient(to_right,black_calc(100%-24px),transparent)] md:group-hover:[mask-image:linear-gradient(to_right,black_calc(100%-52px),transparent_calc(100%-28px))] md:group-focus-within:[mask-image:linear-gradient(to_right,black_calc(100%-52px),transparent_calc(100%-28px))]'
const menuItem =
  'flex h-[32px] w-full items-center gap-2 rounded-md px-2 text-start text-body-sm outline-none transition-colors focus-visible:focus-ring'

/**
 * One chat in the list. Its name runs the full width and is cut, not shortened with "...". On
 * hover a bare "..." opens Pin, Rename and Delete; while the AI answers, hopping dots take its place.
 * Rename turns the name into a field: Enter or leaving it saves, Escape keeps the old name.
 */
function ChatRow({
  item,
  current,
  renaming,
  menuOpen,
  onPick,
  onMenuOpenChange,
  onTogglePin,
  onStartRename,
  onRename,
  onDelete,
}: {
  item: ChatItem
  current: boolean
  renaming: boolean
  menuOpen: boolean
  onPick: () => void
  onMenuOpenChange: (open: boolean) => void
  onTogglePin: () => void
  onStartRename: () => void
  onRename: (title: string) => void
  onDelete: () => void
}) {
  const { t } = useTranslation('aiContent')
  const title = item.title || t('history.untitled')

  if (renaming)
    return (
      <li>
        <RenameField title={item.title} onDone={onRename} />
      </li>
    )

  const actionsShown = menuOpen || item.pending
  return (
    <li className="group relative">
      <button
        type="button"
        aria-current={current ? 'true' : undefined}
        title={title}
        onClick={onPick}
        className={
          'block w-full rounded-lg px-3 py-2 text-start text-body-sm transition-colors focus-visible:focus-ring ' +
          (current
            ? 'bg-ai-100 font-semibold text-text-primary'
            : 'text-text-secondary group-hover:bg-bg-surface/70 group-hover:text-text-primary')
        }
      >
        <span
          className={
            'block overflow-hidden whitespace-nowrap ' +
            (actionsShown ? TITLE_FADE_BEFORE_BUTTON : TITLE_FADE_ON_HOVER)
          }
        >
          {title}
        </span>
      </button>
      <span className="absolute inset-y-0 end-2 flex items-center">
        {item.pending ? (
          <PendingDots />
        ) : item.unsent ? null : (
          <Dropdown
            placement="bottomRight"
            caret={false}
            highlightTrigger={false}
            open={menuOpen}
            onOpenChange={onMenuOpenChange}
            content={
              <div role="menu" className="grid min-w-[140px] gap-[2px] p-1">
                <button
                  type="button"
                  role="menuitem"
                  onClick={onTogglePin}
                  className={`${menuItem} text-text-primary hover:bg-bg-surface-muted`}
                >
                  {item.pinnedAt ? (
                    <IconPinOff aria-hidden className="shrink-0 text-icon-sm" />
                  ) : (
                    <IconPin aria-hidden className="shrink-0 text-icon-sm" />
                  )}
                  {t(item.pinnedAt ? 'history.unpin' : 'history.pin')}
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={onStartRename}
                  className={`${menuItem} text-text-primary hover:bg-bg-surface-muted`}
                >
                  <IconPencil aria-hidden className="shrink-0 text-icon-sm" />
                  {t('history.rename')}
                </button>
                <div aria-hidden className="mx-1 my-1 h-px bg-border-subtle" />
                <button
                  type="button"
                  role="menuitem"
                  onClick={onDelete}
                  className={`${menuItem} text-error-600 hover:bg-error-50`}
                >
                  <IconTrash aria-hidden className="shrink-0 text-icon-sm" />
                  {t('history.delete')}
                </button>
              </div>
            }
          >
            {/* Just the icon, no background: shown on hover, focus or while the menu is open;
                always on touch screens. */}
            <button
              type="button"
              aria-label={t('history.more', { title })}
              className={
                'flex size-[24px] items-center justify-center text-icon-md text-text-tertiary outline-none transition-opacity hover:text-text-primary focus-visible:opacity-100 focus-visible:focus-ring ' +
                (menuOpen
                  ? 'text-text-primary opacity-100'
                  : 'md:opacity-0 md:group-hover:opacity-100')
              }
            >
              <IconEllipsis aria-hidden />
            </button>
          </Dropdown>
        )}
      </span>
    </li>
  )
}

/** The name being changed; starts from the current name each time it opens. */
function RenameField({ title, onDone }: { title: string; onDone: (title: string) => void }) {
  const { t } = useTranslation('aiContent')
  const [draft, setDraft] = useState(title)
  return (
    <Input
      autoFocus
      size="sm"
      value={draft}
      maxLength={120}
      aria-label={t('history.renameLabel')}
      onChange={(event) => setDraft(event.target.value)}
      onKeyDown={(event) => {
        if (event.key === 'Enter') onDone(draft)
        if (event.key !== 'Escape') return
        // Escape leaves the field here, not the dialog around it.
        event.stopPropagation()
        onDone(title)
      }}
      onBlur={() => onDone(draft)}
      className="h-[36px] rounded-lg text-body-sm"
    />
  )
}

/** Widths of the placeholder rows, so they read as titles of different lengths. */
const SKELETON_ROWS = ['w-[72%]', 'w-[88%]', 'w-[56%]', 'w-[80%]', 'w-[64%]']

/**
 * The chat history while it loads: its heading and rows in place, as in other AI chats, so the
 * column does not jump when the chats arrive (product owner, 2026-12-08).
 */
function ChatListSkeleton() {
  const { t } = useTranslation('aiContent')
  return (
    <div
      role="status"
      aria-label={t('history.loading')}
      className="flex min-h-[200px] flex-1 flex-col gap-2"
    >
      <div className="flex h-[24px] items-center ps-2">
        <span className="h-3 w-[64px] animate-pulse rounded-full bg-bg-surface-muted" />
      </div>
      {SKELETON_ROWS.map((width, index) => (
        <div key={index} className="flex h-[40px] items-center px-3">
          <span className={`h-3 ${width} animate-pulse rounded-full bg-bg-surface-muted`} />
        </div>
      ))}
    </div>
  )
}

/** A chat whose last message is still on its way to the API, e.g. while its files upload. */
export type WaitingChat = {
  id: string
  title: string
  /** Not in the history yet. */
  isNew: boolean
  /** It could not be sent; opening the chat puts it back in the composer. */
  failed: boolean
}

/** A row of the history; `unsent` is a new chat the API does not know yet. */
type ChatItem = AiConversationSummary & { unsent?: boolean }

/** Chats split into "Pinned", "Recent" and "Earlier", filtered by the search. */
function ChatList({
  brandId,
  conversations,
  currentId,
  historyDays,
  searchRequest = 0,
  onPick,
  onNew,
  onDeleted,
}: {
  brandId: string
  conversations: ChatItem[]
  currentId: string | null
  historyDays: number
  /** Goes up each time Ctrl/Cmd+K asks for the search box. */
  searchRequest?: number
  onPick: (id: string) => void
  onNew: () => void
  onDeleted: (id: string) => void
}) {
  const { t } = useTranslation('aiContent')
  const toast = useToast()
  const errorMessage = useApiErrorMessage('aiContent')
  const removeChat = useDeleteAiConversation()
  const updateChat = useUpdateAiConversation()
  // The row whose menu is open keeps its button shown; the chat waiting for a "yes" to delete.
  const [menuFor, setMenuFor] = useState<string | null>(null)
  const [renamingId, setRenamingId] = useState<string | null>(null)
  // An empty or unchanged name keeps the old one.
  const rename = (item: AiConversationSummary, title: string) => {
    setRenamingId(null)
    const next = title.replace(/\s+/g, ' ').trim()
    if (!next || next === item.title) return
    updateChat.mutate(
      { brandId, conversationId: item.id, title: next },
      { onError: (error) => toast.error({ title: errorMessage(error, t('history.renameError')) }) },
    )
  }
  const setPinned = (item: AiConversationSummary, pinned: boolean) => {
    updateChat.mutate(
      { brandId, conversationId: item.id, pinned },
      {
        onError: (error) =>
          toast.error({
            title: errorMessage(error, t(pinned ? 'history.pinError' : 'history.unpinError')),
          }),
      },
    )
  }
  // Unpinned past the retention, a chat is deleted: that asks for a "yes" first.
  const [toUnpin, setToUnpin] = useState<AiConversationSummary | null>(null)
  const togglePin = (item: AiConversationSummary) => {
    if (!item.pinnedAt) return setPinned(item, true)
    const keptSince = Date.now() - historyDays * 24 * 60 * 60 * 1000
    if (Date.parse(item.lastActivityAt) < keptSince) return setToUnpin(item)
    setPinned(item, false)
  }
  const [toDelete, setToDelete] = useState<AiConversationSummary | null>(null)
  const confirmDelete = () => {
    if (!toDelete) return
    removeChat.mutate(
      { brandId, conversationId: toDelete.id },
      {
        onSuccess: () => {
          onDeleted(toDelete.id)
          setToDelete(null)
          toast.success({ title: t('history.deleted') })
        },
        onError: (error) => toast.error({ title: errorMessage(error, t('history.deleteError')) }),
      },
    )
  }
  const [query, setQuery] = useState('')
  // The search box shows only once its icon is clicked, and folds away again when left empty.
  const [searching, setSearching] = useState(false)
  const searchBox = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!searchRequest) return
    setSearching(true)
    // Already open, it only needs the focus; a new box takes it by itself.
    searchBox.current?.querySelector('input')?.focus()
  }, [searchRequest])
  const toggleSearch = () => {
    if (searching) setQuery('')
    setSearching(!searching)
  }
  const tools = <HistoryTools searching={searching} onSearch={toggleSearch} onNew={onNew} />
  const groups = useMemo(() => {
    const shown = conversations.filter((item) => matchesSearch(item.title, query))
    const since = Date.now() - RECENT_DAYS * 24 * 60 * 60 * 1000
    const others = shown.filter((item) => !item.pinnedAt)
    return [
      { key: 'pinned' as const, items: shown.filter((item) => item.pinnedAt) },
      {
        key: 'recent' as const,
        items: others.filter((item) => Date.parse(item.lastActivityAt) >= since),
      },
      {
        key: 'earlier' as const,
        items: others.filter((item) => Date.parse(item.lastActivityAt) < since),
      },
    ].filter((group) => group.items.length)
  }, [conversations, query])
  const kept = t('history.kept', { count: historyDays })

  // The first group's heading, with the search and new-chat buttons, stays put above the list.
  const firstGroup = groups[0]?.key ?? 'recent'

  return (
    <div className="flex min-h-[200px] flex-1 flex-col gap-2">
      <div className="flex shrink-0 items-center gap-2 ps-2">
        <h4 className="flex flex-1 items-center gap-1 text-label-sm tracking-[0.04em] text-text-tertiary uppercase">
          {t(`history.${firstGroup}`)}
          <Tooltip title={kept}>
            <span
              role="img"
              tabIndex={0}
              aria-label={kept}
              className="flex normal-case focus-visible:focus-ring"
            >
              <IconInfo aria-hidden />
            </span>
          </Tooltip>
        </h4>
        {tools}
      </div>
      {searching ? (
        <div ref={searchBox}>
          <Input
            autoFocus
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== 'Escape') return
              // Escape closes the search here, not the dialog around it.
              event.stopPropagation()
              setQuery('')
              setSearching(false)
            }}
            onBlur={() => {
              if (!query.trim()) setSearching(false)
            }}
            prefix={<IconSearch aria-hidden className="text-text-tertiary" />}
            placeholder={t('history.search')}
            aria-label={t('history.search')}
            allowClear
          />
        </div>
      ) : null}
      <div className="app-scrollbar -me-2 min-h-0 flex-1 overflow-x-hidden overflow-y-auto pe-2">
        {groups.length === 0 ? (
          <p className="py-6 text-center text-body-sm text-text-tertiary">
            {t(query.trim() ? 'history.noMatch' : 'history.empty')}
          </p>
        ) : (
          groups.map((group, index) => (
            <section key={group.key} className="mb-4" aria-label={t(`history.${group.key}`)}>
              {/* The first heading sits in the row above the list. */}
              {index > 0 ? (
                <h4 className="mb-2 ps-2 text-label-sm tracking-[0.04em] text-text-tertiary uppercase">
                  {t(`history.${group.key}`)}
                </h4>
              ) : null}
              {/* The column must not grow to the longest title, or nothing is cut with "...". */}
              <ul className="grid grid-cols-[minmax(0,1fr)] gap-1">
                {group.items.map((item) => (
                  <ChatRow
                    key={item.id}
                    item={item}
                    current={item.id === currentId}
                    renaming={renamingId === item.id}
                    menuOpen={menuFor === item.id}
                    onPick={() => onPick(item.id)}
                    onMenuOpenChange={(open) => setMenuFor(open ? item.id : null)}
                    onTogglePin={() => {
                      setMenuFor(null)
                      togglePin(item)
                    }}
                    onStartRename={() => {
                      setMenuFor(null)
                      setRenamingId(item.id)
                    }}
                    onRename={(title) => rename(item, title)}
                    onDelete={() => {
                      setMenuFor(null)
                      setToDelete(item)
                    }}
                  />
                ))}
              </ul>
            </section>
          ))
        )}
      </div>
      <ConfirmDialog
        open={toDelete !== null}
        tone="destructive"
        icon={<IconTrash aria-hidden className="text-error-600" />}
        title={t('history.deleteTitle')}
        description={t('history.deleteDescription', {
          title: toDelete?.title || t('history.untitled'),
        })}
        confirmLabel={t('history.deleteConfirm')}
        cancelLabel={t('history.cancel')}
        loading={removeChat.isPending}
        onConfirm={confirmDelete}
        onClose={() => {
          if (!removeChat.isPending) setToDelete(null)
        }}
      />
      <ConfirmDialog
        open={toUnpin !== null}
        tone="destructive"
        icon={<IconPinOff aria-hidden className="text-error-600" />}
        title={t('history.unpinTitle')}
        description={t('history.unpinDescription', {
          title: toUnpin?.title || t('history.untitled'),
          count: historyDays,
        })}
        confirmLabel={t('history.unpinConfirm')}
        cancelLabel={t('history.cancel')}
        onConfirm={() => {
          if (toUnpin) setPinned(toUnpin, false)
          setToUnpin(null)
        }}
        onClose={() => setToUnpin(null)}
      />
    </div>
  )
}

/**
 * The left column: the chat history and credits, with ⚙ for the Brand profile and posting.
 * Collapsed, it keeps icons only, each with a tooltip.
 */
export function AiSidebar({
  brandId,
  pages,
  pageIds,
  hasProfile,
  historyDays,
  credits,
  currentId,
  collapsed,
  background,
  onToggle,
  onPick,
  onNew,
  onDeleted,
  onOpenSettings,
  onPickPages,
  onStartTyping,
  phoneOpen = false,
  searchRequest = 0,
  waiting,
}: {
  brandId: string
  pages: Pages
  /** The accounts ticked in the composer, for the first-run steps. */
  pageIds: string[]
  hasProfile: boolean
  historyDays: number
  credits: Pick<AiAvailability, 'creditsRemaining' | 'creditsTotal' | 'creditsResetAt'>
  currentId: string | null
  collapsed: boolean
  background: string
  onToggle: () => void
  onPick: (id: string) => void
  onNew: () => void
  /** A chat was deleted; the open one is left for a new chat. */
  onDeleted: (id: string) => void
  /** On a phone the column covers the chat while open, and is hidden otherwise. */
  phoneOpen?: boolean
  /** ⚙: the Brand profile and how the AI posts. */
  onOpenSettings: () => void
  /** Opens the account list over the composer. */
  onPickPages: () => void
  /** Puts the cursor in the composer. */
  onStartTyping: () => void
  /** Goes up each time Ctrl/Cmd+K asks for the chat search. */
  searchRequest?: number
  waiting: WaitingChat[]
}) {
  const { t } = useTranslation('aiContent')
  const conversations = useAiConversations(brandId)
  // New chats still being sent come first; a known chat only shows as busy.
  const chats = useMemo<ChatItem[]>(() => {
    const now = new Date().toISOString()
    return [
      ...waiting
        .filter((item) => item.isNew)
        .map(({ id, title, failed }) => ({
          id,
          title,
          lastActivityAt: now,
          pending: !failed,
          pinnedAt: null,
          unsent: true,
        }))
        .reverse(),
      ...(conversations.data ?? []).map((item) =>
        waiting.some((entry) => entry.id === item.id && !entry.failed)
          ? { ...item, pending: true }
          : item,
      ),
    ]
  }, [waiting, conversations.data])
  if (collapsed)
    return (
      <aside
        aria-label={t('modal.title')}
        className="flex flex-col items-center gap-2 border-e border-ai-100 bg-ai-50 px-4 py-5"
      >
        <span className="flex size-[40px] items-center justify-center" title={t('modal.title')}>
          <AiMark className="w-[24px]" />
        </span>
        <Tooltip title={t('sidebar.expand')} placement="right">
          <button
            type="button"
            aria-label={t('sidebar.expand')}
            onClick={onToggle}
            className={railNeutral}
          >
            <IconPanelLeftOpen aria-hidden />
          </button>
        </Tooltip>
        <div aria-hidden className="h-px w-full bg-ai-100" />
        <Tooltip title={t('history.new')} placement="right">
          <button type="button" aria-label={t('history.new')} onClick={onNew} className={railAi}>
            <IconCompose aria-hidden />
          </button>
        </Tooltip>
        <ul className="grid gap-1" aria-label={t('history.title')}>
          {(conversations.data ?? []).slice(0, RAIL_CHATS).map((item) => (
            <li key={item.id}>
              <Tooltip title={item.title || t('history.untitled')} placement="right">
                <button
                  type="button"
                  aria-label={item.title || t('history.untitled')}
                  aria-current={item.id === currentId ? 'true' : undefined}
                  onClick={() => onPick(item.id)}
                  className={
                    item.id === currentId ? railButton + ' bg-ai-100 text-ai-700' : railNeutral
                  }
                >
                  <IconChat aria-hidden />
                </button>
              </Tooltip>
            </li>
          ))}
        </ul>
        <div className="mt-auto grid justify-items-center gap-2 border-t border-ai-100 pt-3">
          <SettingsButton hasProfile={hasProfile} onOpen={() => onOpenSettings()} />
          <AiCreditsRail {...credits} />
        </div>
      </aside>
    )

  return (
    <aside
      aria-label={t('modal.title')}
      className={`app-scrollbar flex min-h-0 min-w-0 flex-col gap-4 overflow-y-auto border-ai-100 bg-ai-50 bg-cover bg-right-bottom p-5 max-md:absolute max-md:inset-0 max-md:z-10 md:border-e ${phoneOpen ? '' : 'max-md:hidden'}`}
      // Quoted: a small SVG is inlined as a data URL that may hold spaces.
      style={{ backgroundImage: `url("${background}")` }}
    >
      {/* On a phone the dialog's close button sits in this row's corner. */}
      <div className="flex items-center gap-2 max-md:pe-10">
        <h2 className="flex flex-1 items-center gap-2 text-heading-4 text-text-primary">
          <AiMark className="w-[28px]" />
          {t('modal.title')}
        </h2>
        <Tooltip title={t('sidebar.collapse')}>
          <button
            type="button"
            aria-label={t('sidebar.collapse')}
            onClick={onToggle}
            className="flex size-[32px] items-center justify-center rounded-lg text-icon-md text-text-secondary transition-colors hover:bg-bg-surface hover:text-ai-600 focus-visible:focus-ring"
          >
            <IconPanelLeftClose aria-hidden />
          </button>
        </Tooltip>
      </div>

      {conversations.isPending ? (
        <ChatListSkeleton />
      ) : conversations.isError ? (
        // Small on purpose: the column still has to show the Pages and options below.
        <div className="flex min-h-[200px] flex-1 flex-col items-center justify-center gap-3 text-center">
          <p className="text-body-sm text-text-secondary">{t('history.loadError')}</p>
          <Button size="sm" onClick={() => void conversations.refetch()}>
            {t('progress.tryAgain')}
          </Button>
        </div>
      ) : chats.length === 0 ? (
        <GettingStarted
          hasProfile={hasProfile}
          pagesPicked={pageIds.length > 0}
          soleAccount={pages.length === 1}
          historyDays={historyDays}
          onProfile={() => onOpenSettings()}
          onPages={onPickPages}
          onRequest={onStartTyping}
        />
      ) : (
        <ChatList
          brandId={brandId}
          conversations={chats}
          currentId={currentId}
          historyDays={historyDays}
          searchRequest={searchRequest}
          onPick={onPick}
          onNew={onNew}
          onDeleted={onDeleted}
        />
      )}

      <div className="flex shrink-0 items-stretch gap-2 border-t border-ai-100 pt-3">
        <div className="min-w-0 flex-1">
          <AiCreditsMeter {...credits} />
        </div>
        <SettingsButton
          hasProfile={hasProfile}
          onOpen={() => onOpenSettings()}
          className="aspect-square bg-bg-surface/80"
        />
      </div>
    </aside>
  )
}
