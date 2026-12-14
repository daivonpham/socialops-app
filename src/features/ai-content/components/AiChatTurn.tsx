import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { CodedError } from '@/shared/api/errors'
import { useApiErrorMessage } from '@/shared/hooks'
import { openFile, saveFile } from '@/shared/lib/openFile'
import {
  Alert,
  Avatar,
  Button,
  Dropdown,
  IconCheck,
  IconCheckSolid,
  IconChevronDown,
  IconCopy,
  IconDownloadLine,
  IconEdit,
  IconFileText,
  IconOpen,
  IconRefresh,
  IconSendLine,
  IconThumbsDown,
  IconThumbsUp,
  Popover,
  Image,
  ImagePreviewGroup,
  MarkdownText,
  Tabs,
  Textarea,
  useToast,
  VideoThumbnail,
} from '@/shared/ui'
import {
  AI_GENERAL_CAPTION_KEY,
  type AiAvailability,
  type AiFeedback,
  type AiGeneration,
  type AiPartialSuggestion,
  type AiPlanIdea,
  type AiPlatform,
  type AiPostIntent,
  type AiTikTokChoices,
  type AiLiveText,
  type AiTemplateOption,
  type AiTurnFile,
  useAiLiveText,
} from '../api'
import { AiGenerationProgress, AiWorking } from './AiGenerationProgress'
import { turnDuration } from '../model/turnTime'
import { PageCheckList } from './PageCheckList'
import { isPastedFile, PastedCard, PastedTextModal } from './ComposerAttachments'
import { PlatformMark } from './ComposerTargets'
import {
  currentPlan,
  INTENT_HINT_KEY,
  INTENT_LABEL_KEY,
  intentOf,
  planProblem,
  POST_WAYS,
  PostOptions,
  postExtras,
  keepPlan,
  useFormatLabel,
  type KeptPlan,
  type PostPlan,
} from './PostOptions'

/** One post to send: the suggestion, how, where, and what the person chose on its card. */
export type AiPostEntry = {
  turn: AiGeneration
  intent: AiPostIntent
  pageIds: string[]
  scheduledAt?: string
  tiktok?: AiTikTokChoices
}

export type AiTurnActions = {
  /** "Use": opens the post screen filled with the suggestion. */
  onUse: (turn: AiGeneration, scheduledAt?: string) => void
  /** `pageIds`: where it goes, the turn's own Pages unless it was made without any. */
  onPost: (entry: AiPostEntry) => void
  /** One tap for every post of a split request that is ready. */
  onPostAll: (entries: AiPostEntry[]) => void
  /** Asks the AI, in a new turn, to remake a post that breaks the rules of its kind. */
  onFixFormat: (turn: AiGeneration) => void
  onAnotherIdea: (turn: AiGeneration) => void
  onEdit: (turn: AiGeneration) => void
  /** 👍 or 👎 on a suggestion; the same again clears it. */
  onFeedback: (turn: AiGeneration, rating: AiFeedback | null) => void
  /** Asks the AI, in a new turn, for captions to go with the media of a turn that has none. */
  onWriteCaptions: (turn: AiGeneration) => void
  /**
   * The request sent again as a new one, with new words and the same files. `key` stays the same
   * for a retry of the same edit. Resolves true once it is sent.
   */
  onResend: (turn: AiGeneration, text: string, key: string) => Promise<boolean>
  onOpenContent: (contentId: string, platform: AiPlatform) => void
  /** Has a post written for each idea of a plan. Resolves true once sent. */
  onWritePlan: (turn: AiGeneration) => Promise<boolean>
}

/** What the person asked, as it reads in the chat. */
function requestText(
  turn: AiGeneration,
  templates: AiTemplateOption[] | undefined,
  labels: { anotherIdea: string; remake: string },
): string {
  if (turn.kind === 'retry') return labels.anotherIdea
  // A post standing on its own is only ever made again by "Let the AI fix it".
  if (turn.kind === 'post') return labels.remake
  if (turn.kind === 'edit') return turn.brief.instruction ?? ''
  const fields = templates?.find((item) => item.key === turn.templateKey)?.briefFields ?? []
  return Object.entries(turn.brief)
    .map(([key, value]) => {
      const label = fields.find((field) => field.key === key && key !== 'topic')?.label
      return label ? `${label}: ${value}` : value
    })
    .join('\n')
}

/** How long the copy icon shows its check. */
const COPIED_MS = 1500

/** A copy button whose icon turns to a check for a moment once the text is copied. */
function useCopy(errorKey: 'chat.copyError' | 'chat.copyRequestError') {
  const { t } = useTranslation('aiContent')
  const toast = useToast()
  const [copied, setCopied] = useState(false)
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      toast.error({ title: t(errorKey) })
      return
    }
    setCopied(true)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setCopied(false), COPIED_MS)
  }
  return { copied, copy }
}

/**
 * The words of a request changed in place. Sending asks again as a new request, with the same
 * files; Escape or "Cancel" leaves it as it was.
 */
function RequestEditor({
  initial,
  busy,
  onCancel,
  onSend,
}: {
  initial: string
  busy: boolean
  onCancel: () => void
  onSend: (text: string) => Promise<void>
}) {
  const { t } = useTranslation('aiContent')
  const [text, setText] = useState(initial)
  const [sending, setSending] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => box.current?.querySelector('textarea')?.focus(), [])
  const ready = Boolean(text.trim()) && !busy && !sending

  const send = async () => {
    if (!ready) return
    setSending(true)
    try {
      await onSend(text.trim())
    } finally {
      setSending(false)
    }
  }

  // Enter sends and Shift+Enter starts a new line, as in the composer.
  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      onCancel()
      return
    }
    if (event.key !== 'Enter' || event.shiftKey) return
    if (event.nativeEvent.isComposing || event.keyCode === 229) return
    event.preventDefault()
    void send()
  }

  return (
    <div
      ref={box}
      className="w-full rounded-xl border border-ai-300 bg-bg-surface px-4 pt-3 pb-3 shadow-xs"
    >
      <Textarea
        value={text}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={onKeyDown}
        onFocus={(event) => {
          const end = event.currentTarget.value.length
          event.currentTarget.setSelectionRange(end, end)
        }}
        autoSize={{ minRows: 1, maxRows: 8 }}
        maxLength={2000}
        aria-label={t('chat.editRequestLabel')}
        className="app-scrollbar !resize-none !border-0 !p-0 !shadow-none"
      />
      <div className="mt-3 flex justify-end gap-2">
        <Button size="sm" disabled={sending} onClick={onCancel}>
          {t('modal.cancel')}
        </Button>
        <Button
          size="sm"
          variant="primary"
          loading={sending}
          disabled={!ready}
          onClick={() => void send()}
        >
          {t('chat.resend')}
        </Button>
      </div>
    </div>
  )
}

function UserMessage({
  turn,
  templates,
  busy,
  onResend,
  openEditor,
  onEditorOpened,
}: {
  turn: AiGeneration
  templates: AiTemplateOption[] | undefined
  busy: boolean
  onResend: AiTurnActions['onResend']
  /** Set to open the editor of this message, as ↑ in an empty composer does. */
  openEditor?: boolean
  onEditorOpened?: () => void
}) {
  const { t } = useTranslation('aiContent')
  const template = templates?.find((item) => item.key === turn.templateKey)
  const text = requestText(turn, templates, {
    anotherIdea: t('chat.anotherIdea'),
    remake: t('formats.remakeRequest'),
  })
  const { copied, copy } = useCopy('chat.copyRequestError')
  // Set while the words are being changed; one key per edit, so a retry cannot send it twice.
  const [editKey, setEditKey] = useState<string | null>(null)
  // "Try another idea" and "Edit again" ask about an answer, so only a fresh request is asked again.
  const editable = turn.kind === 'new'
  useEffect(() => {
    if (!openEditor) return
    if (editable && !busy) setEditKey(crypto.randomUUID())
    onEditorOpened?.()
  }, [openEditor, editable, busy, onEditorOpened])

  return (
    <div className="group flex flex-col items-end gap-2">
      {turn.attachments.length ? (
        <ImagePreviewGroup>
          <ul className="flex flex-wrap justify-end gap-2" aria-label={t('attach.list')}>
            {turn.attachments.map((file) => (
              <li key={file.id}>
                {isPastedFile(file.name) ? (
                  <PastedHistoryCard url={file.url} name={file.name} />
                ) : file.type === 'image' ? (
                  <Image
                    src={file.url}
                    alt={file.name}
                    wrapperClassName="!block size-[56px] overflow-hidden rounded-lg border border-border-subtle [&_.ant-image-mask]:!hidden"
                    className="!size-full cursor-pointer object-cover"
                  />
                ) : file.type === 'video' ? (
                  <VideoThumbnail
                    src={file.url}
                    name={file.name}
                    className="h-[96px] w-[56px] rounded-lg border border-border-subtle"
                  />
                ) : (
                  <button
                    type="button"
                    title={file.name}
                    aria-label={t('attach.open', { name: file.name })}
                    onClick={() => openFile({ url: file.url, name: file.name })}
                    className="flex h-[56px] max-w-[200px] items-center gap-2 rounded-lg border border-border-subtle bg-bg-surface px-3 text-body-sm text-text-secondary hover:border-ai-300 focus-visible:focus-ring"
                  >
                    <IconFileText aria-hidden className="shrink-0 text-icon-md text-ai-500" />
                    <span className="truncate">{file.name}</span>
                  </button>
                )}
              </li>
            ))}
          </ul>
        </ImagePreviewGroup>
      ) : null}
      {editKey ? (
        <RequestEditor
          initial={turn.brief.topic ?? ''}
          busy={busy}
          onCancel={() => setEditKey(null)}
          onSend={async (next) => {
            if (await onResend(turn, next, editKey)) setEditKey(null)
          }}
        />
      ) : (
        <>
          <div className="max-w-[80%] rounded-xl rounded-ee-sm bg-ai-100 px-4 py-3 text-body-sm whitespace-pre-wrap text-text-primary">
            {template ? (
              <span className="mb-1 block text-label-sm text-ai-700">{template.name}</span>
            ) : null}
            {text}
          </div>
          {/* Shown on hover; always there for keyboards and touch screens. */}
          <div className="flex items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100 [@media(hover:none)]:opacity-100">
            <IconAction
              label={t(copied ? 'chat.copied' : 'chat.copyRequest')}
              onClick={() => void copy(text)}
            >
              {copied ? <IconCheckSolid /> : <IconCopy />}
            </IconAction>
            {editable ? (
              <IconAction
                label={t('chat.editRequest')}
                disabled={busy}
                onClick={() => setEditKey(crypto.randomUUID())}
              >
                <IconEdit />
              </IconAction>
            ) : null}
          </div>
        </>
      )}
    </div>
  )
}

/** Text the customer pasted, as the card it was in the composer; it opens to read in a modal. */
function PastedHistoryCard({ url, name }: { url: string; name: string }) {
  const { t } = useTranslation('aiContent')
  const [text, setText] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  const [open, setOpen] = useState(false)
  useEffect(() => {
    let current = true
    fetch(url)
      .then((response) => {
        if (!response.ok) throw new Error(String(response.status))
        return response.text()
      })
      .then((body) => current && setText(body))
      // The card still shows; the modal says the text could not be loaded.
      .catch(() => current && setFailed(true))
    return () => {
      current = false
    }
  }, [url])
  return (
    <>
      <button
        type="button"
        aria-label={t('attach.open', { name })}
        onClick={() => setOpen(true)}
        className="block rounded-lg text-start focus-visible:focus-ring"
      >
        <PastedCard text={text?.slice(0, 400) || t('attach.pasted')} />
      </button>
      {open ? <PastedTextModal text={text} failed={failed} onClose={() => setOpen(false)} /> : null}
    </>
  )
}

function ActionButton({
  icon,
  children,
  primary = false,
  disabled = false,
  joined = false,
  onClick,
}: {
  icon: ReactNode
  children: ReactNode
  primary?: boolean
  disabled?: boolean
  /** The first half of a split button: square where the menu half meets it. */
  joined?: boolean
  /** Left out when a Popover around the button handles the click. */
  onClick?: () => void
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={
        `inline-flex h-[32px] items-center gap-2 px-3 text-label-md transition-colors focus-visible:focus-ring disabled:cursor-not-allowed disabled:opacity-50 ${joined ? 'rounded-s-lg' : 'rounded-lg'} ` +
        (primary
          ? 'bg-linear-to-br from-ai-400 to-ai-600 text-text-inverse shadow-xs hover:brightness-110'
          : 'border border-border-subtle bg-bg-surface text-text-secondary hover:border-ai-300 hover:text-ai-700')
      }
    >
      <span aria-hidden className="text-icon-sm">
        {icon}
      </span>
      {children}
    </button>
  )
}

/** A small icon button, named for screen readers. */
function IconAction({
  label,
  disabled = false,
  pressed,
  onClick,
  children,
}: {
  label: string
  disabled?: boolean
  /** For a toggle, such as 👍: whether it is on. */
  pressed?: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={pressed}
      disabled={disabled}
      onClick={onClick}
      className={
        'flex size-6 items-center justify-center rounded-md text-icon-sm transition-colors hover:bg-bg-surface-muted focus-visible:focus-ring disabled:cursor-not-allowed disabled:opacity-50 ' +
        (pressed ? 'text-ai-600' : 'text-text-tertiary hover:text-text-secondary')
      }
    >
      {children}
    </button>
  )
}

/**
 * "Worked for 2m 22s" above the answer. While the AI works it counts up each second from when
 * the request was sent; nothing shows on finished turns from before the end time was kept.
 */
function WorkedFor({ turn }: { turn: AiGeneration }) {
  const { t, i18n } = useTranslation('aiContent')
  const unfinished = turn.status === 'queued' || turn.status === 'running'
  const now = useSecondTick(unfinished)
  // A clock a little behind the server's still reads as a second, not as nothing.
  const end = unfinished
    ? new Date(Math.max(now, Date.parse(turn.createdAt))).toISOString()
    : turn.finishedAt
  const duration = turnDuration(turn.createdAt, end, i18n.resolvedLanguage ?? 'vi-VN')
  if (!duration) return null
  return (
    <p className="border-b border-border-subtle pb-3 text-body-sm text-text-tertiary">
      {t('chat.workedFor', { duration })}
    </p>
  )
}

/** The time now, renewed each second while `active`. */
function useSecondTick(active: boolean): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!active) return
    setNow(Date.now())
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [active])
  return now
}

/**
 * The one tap: publish, schedule, or send for approval, as the person's role and the card's
 * choices say. A suggestion made without Pages goes to the only Page there is, or asks which ones
 * first.
 */
/**
 * The post button with its menu, as on the post screen: save as a draft, schedule, or post now,
 * each sent for approval when the person may not post directly. The menu stays open to change
 * the way even while the button waits for a choice the card still needs.
 */
function OneTapButton({
  turn,
  pages,
  plan,
  onPlanChange,
  canPublishDirect,
  busy,
  disabled,
  onPost,
}: {
  turn: AiGeneration
  pages: AiAvailability['pages']
  plan: PostPlan
  onPlanChange: (plan: PostPlan) => void
  canPublishDirect: boolean
  busy: boolean
  disabled: boolean
  onPost: AiTurnActions['onPost']
}) {
  const { t } = useTranslation('aiContent')
  const menu = (
    <Dropdown
      placement="bottomRight"
      highlightTrigger={false}
      selectedKey={plan.when}
      items={POST_WAYS.map((when) => {
        const intent = intentOf({ ...plan, when }, canPublishDirect)
        return {
          key: when,
          label: (
            <span className="grid min-w-56 gap-0.5 py-1">
              <span className="text-body-sm text-text-primary">{t(INTENT_LABEL_KEY[intent])}</span>
              <span className="text-caption text-text-tertiary">{t(INTENT_HINT_KEY[intent])}</span>
            </span>
          ),
        }
      })}
      onSelect={(when) => onPlanChange({ ...plan, when: when as PostPlan['when'] })}
    >
      <button
        type="button"
        disabled={busy}
        aria-label={t('post.chooseWay')}
        // Faded with the button beside it, yet open: another way may need nothing more.
        className={`inline-flex h-[32px] items-center rounded-e-lg border-s border-text-inverse/30 bg-linear-to-br from-ai-500 to-ai-600 px-2 text-icon-sm text-text-inverse shadow-xs transition-[filter,opacity] hover:opacity-100 hover:brightness-110 focus-visible:focus-ring disabled:cursor-not-allowed disabled:opacity-50 ${disabled ? 'opacity-50' : ''}`}
      >
        <IconChevronDown aria-hidden />
      </button>
    </Dropdown>
  )
  return (
    <span className="inline-flex">
      <PostNowButton
        turn={turn}
        pages={pages}
        plan={plan}
        canPublishDirect={canPublishDirect}
        disabled={disabled}
        onPost={onPost}
      />
      {menu}
    </span>
  )
}

/** The half of the post button that posts; a post made for no account first asks which. */
function PostNowButton({
  turn,
  pages,
  plan,
  canPublishDirect,
  disabled,
  onPost,
}: {
  turn: AiGeneration
  pages: AiAvailability['pages']
  plan: PostPlan
  canPublishDirect: boolean
  disabled: boolean
  onPost: AiTurnActions['onPost']
}) {
  const { t } = useTranslation('aiContent')
  const [open, setOpen] = useState(false)
  const [picked, setPicked] = useState<string[]>([])
  const intent = intentOf(plan, canPublishDirect)
  const label = t(INTENT_LABEL_KEY[intent])
  const choices = pages.filter((page) => page.platform === turn.platform)
  const post = (pageIds: string[]) => onPost({ turn, intent, pageIds, ...postExtras(plan, turn) })

  if (turn.socialAccountIds.length || choices.length <= 1) {
    const pageIds = turn.socialAccountIds.length
      ? turn.socialAccountIds
      : choices.map((page) => page.id)
    return (
      <ActionButton
        primary
        joined
        icon={<IconSendLine />}
        disabled={disabled}
        onClick={() => post(pageIds)}
      >
        {label}
      </ActionButton>
    )
  }

  return (
    <Popover
      placement="bottomLeft"
      open={open}
      onOpenChange={(next) => setOpen(next && !disabled)}
      content={
        <div className="grid w-[288px] gap-2 p-2">
          <p className="px-2 pt-1 text-label-md text-text-primary">{t('chat.pickPages')}</p>
          <PageCheckList
            pages={choices}
            value={picked}
            onChange={setPicked}
            hoverClassName="hover:bg-bg-surface-muted"
          />
          <div className="flex justify-end">
            <ActionButton
              primary
              icon={<IconSendLine />}
              disabled={disabled || picked.length === 0}
              onClick={() => {
                setOpen(false)
                post(picked)
              }}
            >
              {label}
            </ActionButton>
          </div>
        </div>
      }
    >
      <span className="inline-flex rounded-s-lg">
        <ActionButton primary joined icon={<IconSendLine />} disabled={disabled}>
          {label}
        </ActionButton>
      </span>
    </Popover>
  )
}

function SuggestionCard({
  brandId,
  turn,
  pages,
  canPublishDirect,
  busy,
  editing,
  actions,
  plan: givenPlan,
  onPlanChange,
}: {
  brandId: string
  turn: AiGeneration
  pages: AiAvailability['pages']
  canPublishDirect: boolean
  busy: boolean
  editing: boolean
  actions: AiTurnActions
  /** Kept by a split request, so its "Post all" sends what each card chose. */
  plan?: PostPlan
  onPlanChange?: (plan: PostPlan) => void
}) {
  const { t } = useTranslation('aiContent')
  const errorMessage = useApiErrorMessage('aiContent')
  const { copied, copy } = useCopy('chat.copyError')
  const [ownPlan, setOwnPlan] = useState<KeptPlan>()
  const plan = givenPlan ?? currentPlan(turn, ownPlan)
  const setPlan = onPlanChange ?? ((next: PostPlan) => setOwnPlan(keepPlan(turn, next)))
  const [tiktokBlocked, setTikTokBlocked] = useState(false)
  const formatLabel = useFormatLabel()(turn.format, turn)
  const problem = planProblem(plan, turn)
  const broken = turn.formatErrorCode ?? null
  const suggestion = turn.suggestion!
  const ids = turn.socialAccountIds
  const [pageId, setPageId] = useState(ids[0] ?? AI_GENERAL_CAPTION_KEY)
  const nameOf = (id: string) => pages.find((page) => page.id === id)?.name ?? t('chat.unknownPage')
  const pageTag = (id: string) => (
    <span className="inline-flex min-w-0 items-center gap-2">
      <span aria-hidden className="inline-flex shrink-0">
        <Avatar
          name={nameOf(id)}
          src={pages.find((page) => page.id === id)?.avatarUrl}
          size="xs"
          fallbackClassName="text-caption"
        />
      </span>
      <span className="truncate">{nameOf(id)}</span>
    </span>
  )
  const used = turn.contentId
  const caption = suggestion.captions[pageId] ?? ''

  return (
    <div className="grid gap-4">
      <div data-turn-card className="grid gap-3 rounded-xl">
        {ids.length > 1 ? (
          <Tabs
            variant="line"
            value={pageId}
            ariaLabel={t('chat.pagesLabel')}
            options={ids.map((id) => ({ value: id, label: pageTag(id) }))}
            onChange={setPageId}
          />
        ) : ids.length && !turn.parentGenerationId ? (
          // A post of a split request is named by its tab already.
          <span className="text-label-sm text-text-tertiary">{pageTag(pageId)}</span>
        ) : null}
        {formatLabel ? (
          <span className="inline-flex w-fit items-center gap-1 rounded-pill bg-bg-surface-subtle px-2 py-[2px] text-label-sm text-text-secondary">
            <PlatformMark platform={turn.platform} />
            {formatLabel}
          </span>
        ) : null}
        <MarkdownText className="text-body-sm text-text-primary">{caption}</MarkdownText>
        {suggestion.images.length ? (
          <ImagePreviewGroup>
            <ul className="flex flex-wrap gap-2" aria-label={t('chat.images')}>
              {suggestion.images.map((image) => (
                <li key={image.id} className="relative">
                  <SuggestionMedia file={image} />
                  {/* The AI may post images the customer sent; marked, they are not taken for its own. */}
                  {image.fromCustomer ? (
                    <span className="pointer-events-none absolute start-2 bottom-2 rounded-full bg-bg-surface/90 px-2 py-0.5 text-label-sm text-text-secondary shadow-xs">
                      {t('chat.yourImage')}
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
          </ImagePreviewGroup>
        ) : null}
        {turn.imageErrorCode ? (
          <p className="text-body-sm text-warning-700">{t('chat.imageMissing')}</p>
        ) : null}
        {turn.missingImages ? (
          <p className="text-body-sm text-warning-700">
            {t('chat.imagesMissing', { count: turn.missingImages })}
          </p>
        ) : null}
        <VideoNotes turn={turn} />
        {turn.captionErrorCode ? (
          <p className="text-body-sm text-warning-700">{t('chat.captionMissing')}</p>
        ) : null}
        {turn.usedBestPosts ? (
          <p className="text-body-sm text-text-secondary">{t('chat.basedOnBestPosts')}</p>
        ) : null}
        {turn.unreadableFiles.length ? (
          <p className="text-body-sm text-warning-700">
            {t('chat.unreadable', { names: turn.unreadableFiles.join(', ') })}
          </p>
        ) : null}
        {broken && !used ? (
          <div className="flex flex-wrap items-center gap-3 rounded-lg bg-warning-50 px-3 py-2">
            <p className="min-w-0 flex-1 text-body-sm text-warning-700">
              {errorMessage(new CodedError(broken), t('post.formatInvalid'))}
            </p>
            <ActionButton
              icon={<IconRefresh />}
              disabled={busy || editing}
              onClick={() => actions.onFixFormat(turn)}
            >
              {t('post.fixFormat')}
            </ActionButton>
          </div>
        ) : null}
      </div>
      {used || broken ? null : (
        <div className="grid gap-2">
          <PostOptions
            brandId={brandId}
            turn={turn}
            plan={plan}
            onChange={setPlan}
            disabled={busy}
            onBlockedChange={setTikTokBlocked}
          />
          {problem ? <p className="text-caption text-text-tertiary">{t(problem)}</p> : null}
        </div>
      )}
      {/* The actions on the left, copy and another idea at the far right. */}
      <div className="flex flex-wrap items-center gap-2">
        {used ? (
          <>
            <span className="inline-flex items-center gap-1 rounded-full bg-success-50 px-3 py-1 text-label-sm text-success-700">
              <IconCheck aria-hidden />
              {t('chat.used')}
            </span>
            <ActionButton
              icon={<IconOpen />}
              onClick={() => actions.onOpenContent(used, turn.platform)}
            >
              {t('progress.open')}
            </ActionButton>
          </>
        ) : (
          <>
            {broken ? null : (
              <OneTapButton
                turn={turn}
                pages={pages}
                plan={plan}
                onPlanChange={setPlan}
                canPublishDirect={canPublishDirect}
                busy={busy}
                disabled={busy || Boolean(problem) || (tiktokBlocked && plan.when !== 'draft')}
                onPost={actions.onPost}
              />
            )}
            <ActionButton
              icon={<IconCheck />}
              onClick={() => actions.onUse(turn, plan.when === 'schedule' ? plan.time : undefined)}
            >
              {t('chat.use')}
            </ActionButton>
            {/* No words to change yet: they are asked for, and the media stays. */}
            {turn.captionErrorCode ? (
              <ActionButton
                icon={<IconEdit />}
                disabled={busy || editing}
                onClick={() => actions.onWriteCaptions(turn)}
              >
                {t('chat.writeCaptions')}
              </ActionButton>
            ) : (
              <ActionButton
                icon={<IconEdit />}
                disabled={busy || editing}
                onClick={() => actions.onEdit(turn)}
              >
                {t('chat.edit')}
              </ActionButton>
            )}
          </>
        )}
        <div className="ms-auto flex items-center gap-2">
          <IconAction
            label={t('chat.feedbackUp')}
            pressed={turn.feedback === 'up'}
            onClick={() => actions.onFeedback(turn, turn.feedback === 'up' ? null : 'up')}
          >
            <IconThumbsUp />
          </IconAction>
          <IconAction
            label={t('chat.feedbackDown')}
            pressed={turn.feedback === 'down'}
            onClick={() => actions.onFeedback(turn, turn.feedback === 'down' ? null : 'down')}
          >
            <IconThumbsDown />
          </IconAction>
          <span aria-hidden className="h-3 w-px bg-border-subtle" />
          <IconAction
            label={t(copied ? 'chat.copied' : 'chat.copy')}
            onClick={() => void copy(caption)}
          >
            {copied ? <IconCheckSolid /> : <IconCopy />}
          </IconAction>
          {/* Another idea writes the post again from the request, which would drop the media. */}
          {used || turn.captionErrorCode ? null : (
            <>
              <span aria-hidden className="h-3 w-px bg-border-subtle" />
              <IconAction
                label={t('chat.anotherIdea')}
                disabled={busy}
                onClick={() => actions.onAnotherIdea(turn)}
              >
                <IconRefresh />
              </IconAction>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

/** The images ready so far. Those still being made show only in the step line. */
function PartialImages({ partial }: { partial: AiPartialSuggestion }) {
  const { t } = useTranslation('aiContent')
  if (!partial.images.length) return null
  return (
    <ul className="flex flex-wrap gap-2" aria-label={t('chat.images')}>
      {partial.images.map((image) => (
        <li key={image.id}>
          <SuggestionMedia file={image} />
        </li>
      ))}
    </ul>
  )
}

/**
 * An image opens in the preview, a video in the player; upright, as social videos mostly are. A
 * button in the corner saves it, as in other AI chats.
 */
function SuggestionMedia({ file }: { file: AiTurnFile }) {
  const { t } = useTranslation('aiContent')
  const [saving, setSaving] = useState(false)
  const media =
    file.type === 'video' ? (
      <VideoThumbnail
        src={file.url}
        name={file.name}
        className="h-[200px] w-[120px] rounded-lg border border-border-subtle"
      />
    ) : (
      <Image
        src={file.url}
        alt={file.name}
        wrapperClassName="!block size-[120px] overflow-hidden rounded-lg border border-border-subtle"
        className="!size-full cursor-pointer object-cover"
      />
    )
  return (
    <div className="group/media relative">
      {media}
      <button
        type="button"
        aria-label={t('chat.download', { name: file.name })}
        title={t('chat.download', { name: file.name })}
        disabled={saving}
        onClick={() => {
          setSaving(true)
          void saveFile(file.url, file.name).finally(() => setSaving(false))
        }}
        // A bare white icon; its shadow keeps it readable on a light picture.
        // Shown on hover or keyboard focus; always shown where there is no hover (touch).
        className="absolute end-1 top-1 flex size-8 items-center justify-center rounded-md text-icon-md text-text-inverse opacity-0 drop-shadow-[0_1px_2px_rgb(0_0_0/0.7)] transition duration-150 group-hover/media:opacity-100 hover:scale-110 focus-visible:opacity-100 focus-visible:focus-ring disabled:cursor-wait [@media(hover:none)]:opacity-100"
      >
        <IconDownloadLine aria-hidden />
      </button>
    </div>
  )
}

/** Videos the AI chose to make and could not, all or some of them. */
function VideoNotes({ turn }: { turn: AiGeneration }) {
  const { t } = useTranslation('aiContent')
  const errorMessage = useApiErrorMessage('aiContent')
  return (
    <>
      {turn.videoErrorCode ? (
        <p className="text-body-sm text-warning-700">
          {errorMessage(new CodedError(turn.videoErrorCode), t('chat.videoMissing'))}
        </p>
      ) : null}
      {turn.missingVideos ? (
        <p className="text-body-sm text-warning-700">
          {t('chat.videosMissing', { count: turn.missingVideos })}
        </p>
      ) : null}
      {turn.montageErrorCode ? (
        <p className="text-body-sm text-warning-700">
          {errorMessage(new CodedError(turn.montageErrorCode), t('chat.montageMissing'))}
        </p>
      ) : null}
    </>
  )
}

/**
 * A suggestion whose words are ready and whose images are not. It has no actions yet: what would
 * be posted is not settled until the images are.
 */
function PartialSuggestion({
  turn,
  partial,
  captions,
  pages,
}: {
  turn: AiGeneration
  partial: AiPartialSuggestion
  captions: Record<string, string>
  pages: AiAvailability['pages']
}) {
  const { t } = useTranslation('aiContent')
  const ids = turn.socialAccountIds.length ? turn.socialAccountIds : [AI_GENERAL_CAPTION_KEY]
  const nameOf = (id: string) => pages.find((page) => page.id === id)?.name ?? t('chat.unknownPage')
  return (
    <div className="grid gap-3">
      {ids.map((id) => (
        <div key={id} className="grid gap-1">
          {ids.length > 1 ? (
            <span className="text-label-sm text-text-tertiary">{nameOf(id)}</span>
          ) : null}
          <MarkdownText className="text-body-sm text-text-primary">
            {captions[id] ?? ''}
          </MarkdownText>
        </div>
      ))}
      <PartialImages partial={partial} />
      {/* Videos first: they take the longest. */}
      <AiWorking
        label={
          partial.pendingMontage
            ? partial.montageProgress === null || partial.montageProgress === undefined
              ? partial.montageStage
                ? t(`progress.running.montageStage.${partial.montageStage}`)
                : t('progress.running.montage')
              : t('progress.running.montagePercent', { percent: partial.montageProgress })
            : partial.pendingVideos
              ? partial.videoProgress === null
                ? t('progress.running.video')
                : t('progress.running.videoPercent', { percent: partial.videoProgress })
              : t(partial.pendingImages ? 'progress.running.image' : 'progress.running.finishing')
        }
      />
    </div>
  )
}

/** The AI's answer as it writes it. Captions never show this way: they wait for the checks. */
function LiveText({ live }: { live: AiLiveText }) {
  return (
    <MarkdownText streaming className="text-body-sm text-text-primary">
      {live.text}
    </MarkdownText>
  )
}

/** A turn the customer stopped: not a failure, so no error is shown. */
const STOPPED = 'AI_GENERATION_STOPPED'

/** What a stopped turn had made by then stays, since it was charged for. */
function StoppedTurn({ turn, pages }: { turn: AiGeneration; pages: AiAvailability['pages'] }) {
  const { t } = useTranslation('aiContent')
  const partial = turn.partial
  if (!partial?.captions && !partial?.images.length)
    return <p className="text-body-sm text-text-tertiary">{t('chat.stoppedEmpty')}</p>
  const ids = turn.socialAccountIds.length ? turn.socialAccountIds : [AI_GENERAL_CAPTION_KEY]
  const nameOf = (id: string) => pages.find((page) => page.id === id)?.name ?? t('chat.unknownPage')
  return (
    <div className="grid gap-3">
      {partial.captions
        ? ids.map((id) => (
            <div key={id} className="grid gap-1">
              {ids.length > 1 ? (
                <span className="text-label-sm text-text-tertiary">{nameOf(id)}</span>
              ) : null}
              <MarkdownText className="text-body-sm text-text-primary">
                {partial.captions?.[id] ?? ''}
              </MarkdownText>
            </div>
          ))
        : null}
      <PartialImages partial={partial} />
      <p className="text-body-sm text-text-tertiary">{t('chat.stopped')}</p>
    </div>
  )
}

/** An idea as it is being changed: its time as the date picker reads it. */
/**
 * Under a plan the AI laid out in its reply: one tap writes a post for each of its ideas, shown as
 * the posts of a split request. The customer changes a plan by asking for another, so only the
 * latest plan of the chat can be written.
 */
function PlanWrite({
  turn,
  ideas,
  latest,
  busy,
  actions,
}: {
  turn: AiGeneration
  ideas: AiPlanIdea[]
  latest: boolean
  busy: boolean
  actions: AiTurnActions
}) {
  const { t } = useTranslation('aiContent')
  const [sending, setSending] = useState(false)
  if (!latest) return <p className="text-caption text-text-tertiary">{t('plan.replaced')}</p>
  const write = async () => {
    setSending(true)
    await actions.onWritePlan(turn)
    setSending(false)
  }
  return (
    <div className="flex flex-wrap items-center gap-3">
      <ActionButton
        primary
        icon={<IconEdit />}
        disabled={busy || sending}
        onClick={() => void write()}
      >
        {t('plan.write', { count: ideas.length })}
      </ActionButton>
      <span className="text-caption text-text-tertiary">{t('plan.cost')}</span>
    </div>
  )
}

function AnswerBody({
  brandId,
  turn,
  pages,
  canPublishDirect,
  busy,
  editing,
  actions,
  plan,
  onPlanChange,
  latestPlan = false,
}: {
  brandId: string
  turn: AiGeneration
  pages: AiAvailability['pages']
  canPublishDirect: boolean
  busy: boolean
  editing: boolean
  actions: AiTurnActions
  plan?: PostPlan
  onPlanChange?: (plan: PostPlan) => void
  /** This turn's plan is the latest of the chat, the one that can be written. */
  latestPlan?: boolean
}) {
  const { t } = useTranslation('aiContent')
  const errorMessage = useApiErrorMessage('aiContent')
  const unfinished = turn.status === 'queued' || turn.status === 'running'
  // Checked captions end the stream.
  const live = useAiLiveText(
    brandId,
    turn.id,
    unfinished && !turn.partial?.captions,
  )

  let body: ReactNode
  if (unfinished && turn.partial?.captions)
    body = (
      <PartialSuggestion
        turn={turn}
        partial={turn.partial}
        captions={turn.partial.captions}
        pages={pages}
      />
    )
  else if (unfinished && live) body = <LiveText live={live} />
  else if (unfinished)
    body = (
      <div className="grid gap-3">
        <AiGenerationProgress turn={turn} />
        {turn.partial ? <PartialImages partial={turn.partial} /> : null}
      </div>
    )
  else if (turn.errorCode === STOPPED) body = <StoppedTurn turn={turn} pages={pages} />
  else if (turn.status === 'failed')
    body = (
      <div>
        <Alert
          variant="pill"
          tone="error"
          title={errorMessage(new CodedError(turn.errorCode ?? 'UNKNOWN'), t('progress.failed'))}
        />
      </div>
    )
  else if (turn.reply && turn.ideas?.length)
    body = (
      <div className="grid gap-4">
        <MarkdownText className="text-body-sm text-text-primary">{turn.reply}</MarkdownText>
        <PlanWrite
          turn={turn}
          ideas={turn.ideas}
          latest={latestPlan}
          busy={busy}
          actions={actions}
        />
      </div>
    )
  else if (turn.reply)
    body = <MarkdownText className="text-body-sm text-text-primary">{turn.reply}</MarkdownText>
  // A turn from when "Send for approval" sent posts by itself, kept in older chats.
  else if (turn.autoSubmit && turn.contentId) {
    const contentId = turn.contentId
    body = (
      <div className="grid gap-3">
        <div className="flex items-start gap-3 rounded-xl border border-success-500 bg-success-50 p-4">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-success-500 text-text-inverse">
            <IconCheck aria-hidden />
          </span>
          <div>
            <p className="text-label-md text-text-primary">{t('chat.submittedTitle')}</p>
            <p className="text-body-sm text-text-secondary">{t('progress.submittedDescription')}</p>
          </div>
        </div>
        {turn.imageErrorCode ? (
          <p className="text-body-sm text-warning-700">{t('progress.imageMissing')}</p>
        ) : null}
        {turn.missingImages ? (
          <p className="text-body-sm text-warning-700">
            {t('chat.imagesMissing', { count: turn.missingImages })}
          </p>
        ) : null}
        <VideoNotes turn={turn} />
        <div>
          <ActionButton
            icon={<IconOpen />}
            onClick={() => actions.onOpenContent(contentId, turn.platform)}
          >
            {t('progress.open')}
          </ActionButton>
        </div>
      </div>
    )
  } else if (turn.suggestion)
    body = (
      <SuggestionCard
        brandId={brandId}
        plan={plan}
        onPlanChange={onPlanChange}
        turn={turn}
        pages={pages}
        canPublishDirect={canPublishDirect}
        busy={busy}
        editing={editing}
        actions={actions}
      />
    )
  else body = <p className="text-body-sm text-text-secondary">{t('progress.failed')}</p>

  return body
}

/**
 * A request the AI split into posts: a tab for each, named by its accounts, and one tap that
 * sends every ready post as its card says.
 */
function SplitAnswer({
  brandId,
  turn,
  pages,
  canPublishDirect,
  busy,
  editing,
  actions,
}: {
  brandId: string
  turn: AiGeneration
  pages: AiAvailability['pages']
  canPublishDirect: boolean
  busy: boolean
  editing: boolean
  actions: AiTurnActions
}) {
  const { t } = useTranslation('aiContent')
  const posts = turn.posts ?? []
  const [activeId, setActiveId] = useState(posts[0]?.id ?? '')
  const [plans, setPlans] = useState<Record<string, KeptPlan>>({})
  const planOf = (post: AiGeneration) => currentPlan(post, plans[post.id])
  const active = posts.find((post) => post.id === activeId) ?? posts[0]
  const ready = posts.filter(
    (post) =>
      post.status === 'succeeded' && post.suggestion && !post.contentId && !post.formatErrorCode,
  )
  const waiting = ready.filter((post) => planProblem(planOf(post), post))
  if (!active) return null

  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4">
      {/* A written plan keeps the table the AI laid it out in. */}
      {turn.ideas && turn.reply ? (
        <MarkdownText className="text-body-sm text-text-primary">{turn.reply}</MarkdownText>
      ) : (
        <p className="text-body-sm text-text-secondary">
          {t('posts.intro', { count: posts.length })}
        </p>
      )}
      <Tabs
        variant="line"
        value={active.id}
        ariaLabel={t('posts.label')}
        options={posts.map((post, index) => ({
          value: post.id,
          label: <PostTab post={post} pages={pages} idea={turn.ideas?.[index]} />,
        }))}
        onChange={setActiveId}
      />
      <div key={active.id} className="min-w-0">
        <AnswerBody
          brandId={brandId}
          turn={active}
          pages={pages}
          canPublishDirect={canPublishDirect}
          busy={busy}
          editing={editing}
          actions={actions}
          plan={planOf(active)}
          onPlanChange={(plan) =>
            setPlans((current) => ({ ...current, [active.id]: keepPlan(active, plan) }))
          }
        />
      </div>
      {ready.length > 1 ? (
        <div className="flex flex-wrap items-center gap-3 border-t border-border-subtle pt-4">
          <ActionButton
            primary
            icon={<IconSendLine />}
            disabled={busy || waiting.length > 0}
            onClick={() =>
              actions.onPostAll(
                ready.map((post) => ({
                  turn: post,
                  intent: intentOf(planOf(post), canPublishDirect),
                  pageIds: post.socialAccountIds,
                  ...postExtras(planOf(post), post),
                })),
              )
            }
          >
            {t(
              ready.every((post) => planOf(post).when === 'schedule')
                ? 'plan.scheduleAll'
                : 'posts.postAll',
              { count: ready.length },
            )}
          </ActionButton>
          {waiting.length ? (
            <span className="text-caption text-text-tertiary">
              {t('posts.postAllWaiting', {
                names: waiting.map((post) => accountsName(post, pages, t)).join(', '),
              })}
            </span>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}

/** The accounts of a post, as its tab names them: the first one, and how many more. */
function accountsName(
  post: AiGeneration,
  pages: AiAvailability['pages'],
  t: (key: 'chat.unknownPage' | 'posts.more', options?: { count: number }) => string,
): string {
  const [first, ...rest] = post.socialAccountIds
  const name = pages.find((page) => page.id === first)?.name ?? t('chat.unknownPage')
  return rest.length ? `${name} ${t('posts.more', { count: rest.length })}` : name
}

/** A post's tab: its first account with its network, and whether it is still being made or used. */
function PostTab({
  post,
  pages,
  idea,
}: {
  post: AiGeneration
  pages: AiAvailability['pages']
  /** A post of a plan is named by its day and idea: its accounts are the same on many tabs. */
  idea?: AiPlanIdea
}) {
  const { t } = useTranslation('aiContent')
  const at = post.publishAt ? new Date(post.publishAt) : null
  const day = at
    ? `${String(at.getDate()).padStart(2, '0')}/${String(at.getMonth() + 1).padStart(2, '0')}`
    : null
  const first = pages.find((page) => page.id === post.socialAccountIds[0])
  const unfinished = post.status === 'queued' || post.status === 'running'
  return (
    <span className="inline-flex min-w-0 items-center gap-2">
      <span aria-hidden className="relative inline-flex shrink-0">
        <Avatar
          name={first?.name ?? t('chat.unknownPage')}
          src={first?.avatarUrl}
          size="xs"
          fallbackClassName="text-caption"
        />
        <span className="absolute -end-1 -bottom-1 flex size-[14px] items-center justify-center rounded-full bg-bg-surface text-caption">
          <PlatformMark platform={post.platform} />
        </span>
      </span>
      <span className="max-w-[220px] truncate">
        {idea ? [day, idea.title].filter(Boolean).join(' · ') : accountsName(post, pages, t)}
      </span>
      {unfinished ? (
        <span
          aria-label={t('posts.making')}
          className="size-2 shrink-0 animate-pulse rounded-full bg-ai-500"
        />
      ) : post.contentId ? (
        <IconCheck aria-label={t('chat.used')} className="shrink-0 text-success-600" />
      ) : post.status === 'failed' ? (
        <span
          aria-label={t('progress.failed')}
          className="size-2 shrink-0 rounded-full bg-error-500"
        />
      ) : null}
    </span>
  )
}

function AssistantMessage(props: {
  brandId: string
  turn: AiGeneration
  pages: AiAvailability['pages']
  canPublishDirect: boolean
  busy: boolean
  editing: boolean
  actions: AiTurnActions
  latestPlan: boolean
}) {
  const { turn } = props
  return (
    <div data-turn-answer={turn.id} className="grid min-w-0 scroll-mt-12 gap-4">
      <WorkedFor turn={turn} />
      {turn.posts?.length ? <SplitAnswer {...props} /> : <AnswerBody {...props} />}
      <TakenFrames turn={turn} />
    </div>
  )
}

/** Frames the AI took from a clip, unless the suggestion already shows them. */
function TakenFrames({ turn }: { turn: AiGeneration }) {
  const { t } = useTranslation('aiContent')
  const shown = new Set([
    ...(turn.suggestion?.images ?? []).map((image) => image.id),
    ...(turn.partial?.images ?? []).map((image) => image.id),
  ])
  const frames = (turn.frames ?? []).filter((frame) => !shown.has(frame.id))
  if (!frames.length) return null
  return (
    <div className="grid gap-2">
      <p className="text-label-sm text-text-tertiary">{t('chat.frames')}</p>
      <ul className="flex flex-wrap gap-2" aria-label={t('chat.frames')}>
        {frames.map((frame) => (
          <li key={frame.id}>
            <SuggestionMedia file={frame} />
          </li>
        ))}
      </ul>
    </div>
  )
}

/** One turn of the chat: the request on the right, the answer on the left. */
export function AiChatTurn({
  brandId,
  turn,
  pages,
  templates,
  canPublishDirect,
  busy,
  editing,
  actions,
  openEditor,
  onEditorOpened,
  latestPlan = false,
}: {
  brandId: string
  turn: AiGeneration
  pages: AiAvailability['pages']
  templates: AiTemplateOption[] | undefined
  canPublishDirect: boolean
  /** An action is under way; the buttons wait for it. */
  busy: boolean
  /** The composer is editing this turn. */
  editing: boolean
  actions: AiTurnActions
  /** Opens the editor of this turn's message (↑ in an empty composer). */
  openEditor?: boolean
  onEditorOpened?: () => void
  /** This turn holds the chat's latest plan of posts. */
  latestPlan?: boolean
}) {
  return (
    <li className="grid gap-8">
      <UserMessage
        turn={turn}
        templates={templates}
        busy={busy}
        onResend={actions.onResend}
        openEditor={openEditor}
        onEditorOpened={onEditorOpened}
      />
      <AssistantMessage
        brandId={brandId}
        turn={turn}
        pages={pages}
        canPublishDirect={canPublishDirect}
        busy={busy}
        editing={editing}
        actions={actions}
        latestPlan={latestPlan}
      />
    </li>
  )
}
