import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react'
import { useTranslation } from 'react-i18next'
import { PLATFORM_META } from '@/features/social-accounts'
import { isApiErrorCode } from '@/shared/api/errors'
import { useAuth } from '@/shared/auth'
import { useApiErrorMessage } from '@/shared/hooks'
import { formatDate } from '@/shared/i18n'
import {
  Alert,
  ConfirmDialog,
  Form,
  IconCheck,
  IconClose,
  IconEdit,
  IconSendLine,
  Input,
  Spin,
  useToast,
} from '@/shared/ui'
import {
  AI_GENERAL_CAPTION_KEY,
  useAiConversation,
  useAiTemplates,
  useConvertAiGeneration,
  useFollowUpAiGeneration,
  usePostAiSuggestion,
  useRefreshAiAvailability,
  useRemakeAiPost,
  useSendAiMessage,
  useStartAiGeneration,
  useStopAiGeneration,
  useAiFeedback,
  useWriteAiPlan,
  type AiAvailability,
  type AiGeneration,
  type AiPlatform,
  type AiSuggestionHandoff,
  type AiTemplateOption,
} from '../api'
import {
  moveDraft,
  readChosenPages,
  readDraft,
  rememberChosenPages,
  rememberDraft,
} from '../model/chatMemory'
import { AiChatTurn, type AiPostEntry, type AiTurnActions } from './AiChatTurn'
import { AiCreditsEmpty } from './AiCreditsEmpty'
import { AiMark } from './AiMark'
import { AiNoAccounts } from './AiNoAccounts'
import { AiOnboarding } from './AiOnboarding'
import { AiSettingsModal } from './AiSettingsModal'
import { ComposerTargets } from './ComposerTargets'
import { PendingTurn } from './PendingTurn'
import type { useAttachments } from './ComposerAttachments'

const FREEFORM = ''
/** The request typed in the composer; templates add their own fields beside it. */
export const TOPIC_KEY = 'topic'
/** Requests a new chat offers to start from, as other AI chats do. */
const STARTERS = ['product', 'promotion', 'montage', 'frames'] as const

export type ContentWorkValues = {
  pageIds: string[]
  brief: Record<string, string>
}

type StartInput = Parameters<ReturnType<typeof useStartAiGeneration>['mutateAsync']>[0]
/** A message on its way: shown in its chat at once, sent when its files are up. One per chat. */
type PendingRequest = {
  /** The chat it was sent from: its id, or the local key of a new one. */
  chat: string
  input: StartInput
  /** What shows in the chat until the real turn arrives. */
  text: string
  templateKey: string
  templateName?: string
  startedAt: number
  /** Handed to the API; waiting for its answer. */
  sent: boolean
  /**
   * The turn the API started, and its chat: the message stays in that chat until the turn shows
   * there, so a new chat never flashes a spinner in between.
   */
  landed?: { id: string; conversationId: string }
  /** It could not be sent, and why unless a file failed; back in the composer when its chat shows. */
  failed?: { error?: unknown }
}

const newKey = (): string => crypto.randomUUID()
/** A little longer than the animation of this class in index.css. */
const FLASH_CLASS = 'ai-turn-flash'
const FLASH_MS = 1800
const soleOf = (pages: AiAvailability['pages']): string[] =>
  pages.length === 1 ? [pages[0]!.id] : []
const initialPageOf = (
  pages: AiAvailability['pages'],
  defaultPageId: string | undefined,
): AiAvailability['pages'][number] | undefined =>
  pages.length === 1 ? pages[0] : pages.find((page) => page.id === defaultPageId)
const unfinished = (turn: AiGeneration): boolean =>
  turn.status === 'queued' || turn.status === 'running'

export type ContentWorkOptions = {
  brandId: string
  /** Null where this person may not make posts: the chat then has no work mode. */
  availability: AiAvailability | null
  /** The network the chat starts on; picking an account of another network moves it there. */
  platform: AiPlatform
  defaultPageId?: string
  /** The open chat, shared with the advisor; null for a new one. */
  conversationId: string | null
  onConversation: (id: string) => void
  /** Opens another chat, or a new one with null. */
  onConversationChange: (id: string | null) => void
  /** The work mode's files, held by the panel so they outlive its layouts. */
  attachments: ReturnType<typeof useAttachments>
  /** The scrolling list of the chat, for "show what is being edited". */
  list: RefObject<HTMLElement | null>
  /** Focuses the message box, after a starter fills it. */
  focusComposer: () => void
  onOpenContent: (contentId: string, platform: AiPlatform) => void
  onUseSuggestion: (suggestion: AiSuggestionHandoff) => void
  onCreated: () => void
  /** Leaves the chat for another screen, such as where accounts are connected. */
  onLeave: () => void
}

/**
 * The content AI's work mode, as it was in its own dialog (`AI_UNIFIED_ASSISTANT_PLAN.md` §3): the
 * request with its accounts, goal and files, the turns it makes and everything they can do, edits,
 * plans, posting and its confirmation. The chat around it draws the list and the composer.
 */
export function useContentWork({
  brandId,
  availability,
  platform: startPlatform,
  defaultPageId,
  conversationId,
  onConversation,
  onConversationChange,
  attachments,
  list,
  focusComposer,
  onOpenContent,
  onUseSuggestion,
  onCreated,
  onLeave,
}: ContentWorkOptions) {
  const { t, i18n } = useTranslation('aiContent')
  const errorMessage = useApiErrorMessage('aiContent')
  const toast = useToast()
  const { user } = useAuth()
  const enabled = availability !== null
  const refreshCredits = useRefreshAiAvailability(brandId)
  const templates = useAiTemplates(enabled ? brandId : null)
  const message = useSendAiMessage()
  const start = useStartAiGeneration()
  const followUp = useFollowUpAiGeneration()
  const remake = useRemakeAiPost()
  const writePlan = useWriteAiPlan()
  const post = usePostAiSuggestion()
  const stop = useStopAiGeneration()
  const convert = useConvertAiGeneration()
  const feedback = useAiFeedback()
  const [form] = Form.useForm<ContentWorkValues>()
  const [templateKey, setTemplateKey] = useState(FREEFORM)
  const [requestKey, setRequestKey] = useState(newKey)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [targetsOpen, setTargetsOpen] = useState(false)
  const pages = useMemo(() => availability?.pages ?? [], [availability?.pages])
  // With no account of the network asked for, the chat starts on one that has some.
  const startNetwork: AiPlatform = pages.some((page) => page.platform === startPlatform)
    ? startPlatform
    : (pages[0]?.platform ?? startPlatform)
  // Answered in this sitting; availability catches up behind it.
  const [onboarded, setOnboarded] = useState(false)
  // A new chat has no id until its first message is sent; this key stands in for it, so several
  // can be on their way at once.
  const [newChat, setNewChat] = useState(newKey)
  const viewed = conversationId ?? newChat
  const [editing, setEditing] = useState<AiGeneration | null>(null)
  // Chats work side by side: each has its own message on its way, request and error.
  const [pendings, setPendings] = useState<PendingRequest[]>([])
  const [sendingIn, setSendingIn] = useState<string[]>([])
  const [errors, setErrors] = useState<Record<string, unknown>>({})
  // Posts waiting for "Publish now" to be confirmed: one card's, or every post of a request.
  const [publishing, setPublishing] = useState<AiPostEntry[] | null>(null)
  const chat = useAiConversation(enabled ? brandId : null, conversationId)
  const flashTimer = useRef<number | undefined>(undefined)
  const statuses = useRef(new Map<string, AiGeneration['status']>())
  const startPages = useMemo(
    () => pages.filter((page) => page.platform === startNetwork),
    [pages, startNetwork],
  )
  // The first-run profile reads a Facebook Page's posts, so it needs one.
  const onboardingPage =
    (startNetwork === 'facebook' ? initialPageOf(startPages, defaultPageId) : undefined) ??
    pages.find((page) => page.platform === 'facebook')
  const turns = useMemo(() => chat.data?.turns ?? [], [chat.data?.turns])
  // A plan is changed by asking for another, so only the latest one can be written.
  const latestPlanId = [...turns].reverse().find((turn) => turn.ideas?.length)?.id
  const pending =
    pendings.find((item) => (item.landed?.conversationId ?? item.chat) === viewed) ?? null
  // One request at a time in a chat, the one waiting for its files included.
  const runningTurn = turns.find(unfinished)
  const working = runningTurn !== undefined || (pending !== null && !pending.failed)
  // ↑ in an empty composer opens the last message for editing.
  const [editRequestOf, setEditRequestOf] = useState<string | null>(null)
  const showPending =
    pending !== null && !pending.failed && !turns.some((turn) => turn.id === pending.landed?.id)
  const chatFailed = chat.isError
  const viewing = useRef(viewed)
  viewing.current = viewed
  const template = templates.data?.find((item) => item.key === templateKey)
  const extraFields = (template?.briefFields ?? []).filter((field) => field.key !== TOPIC_KEY)
  // With a template's own fields to fill, the composer only adds detail.
  const topicRequired = extraFields.length === 0 || editing !== null
  // One Page is simply used; otherwise the Page the screen is on, or none yet.
  const initialPage = initialPageOf(startPages, defaultPageId)
  // Without either, the Pages chosen last time, of those still usable.
  const [rememberedPages] = useState(() =>
    readChosenPages(user?.id, brandId).filter((id) => pages.some((page) => page.id === id)),
  )
  // No error messages here: the send button stays off until the request is complete.
  const watchedPages = Form.useWatch('pageIds', form)
  const watchedBrief = Form.useWatch('brief', form)
  // The networks of the chosen accounts: with one, the request names it; with several, the AI
  // makes a post for each.
  const chosenNetworks = [
    ...new Set(
      (watchedPages ?? []).flatMap((id) => pages.find((page) => page.id === id)?.platform ?? []),
    ),
  ]
  const requestPlatform: AiPlatform | undefined =
    chosenNetworks.length > 1 ? undefined : (chosenNetworks[0] ?? startNetwork)
  const filled = (key: string) => Boolean(watchedBrief?.[key]?.trim())
  const ready = editing
    ? filled(TOPIC_KEY)
    : (!topicRequired || filled(TOPIC_KEY)) &&
      extraFields.every((field) => !field.required || filled(field.key))
  const sending = sendingIn.includes(viewed)
  const sendError = errors[viewed]
  const creditsGone = isApiErrorCode(sendError, 'AI_MEMBER_QUOTA_EXCEEDED')
    ? 'member'
    : isApiErrorCode(sendError, 'AI_QUOTA_EXCEEDED')
      ? 'workspace'
      : null

  // Another chat opened from outside, or a new one: a message being sent stays with its own.
  const lastConversation = useRef(conversationId)
  const keepNewChat = useRef(false)
  useEffect(() => {
    const before = lastConversation.current
    lastConversation.current = conversationId
    if (before === conversationId) return
    setEditing(null)
    // A key kept for a retry belongs to the chat being left.
    setRequestKey(newKey())
    if (conversationId === null && !keepNewChat.current) setNewChat(newKey())
    keepNewChat.current = false
  }, [conversationId])

  /** New chats whose first message is still on its way, or could not go: listed with the chats. */
  const waiting = useMemo(
    () =>
      pendings
        .filter((item) => !item.landed && !item.input.conversationId)
        .map((item) => ({
          id: item.chat,
          title: item.text || item.templateName || '',
          failed: item.failed !== undefined,
        }))
        .reverse(),
    [pendings],
  )

  /** Opens a blank chat, leaving any being sent to go on its own. */
  const startNew = () => {
    setEditing(null)
    setRequestKey(newKey())
    setNewChat(newKey())
    onConversationChange(null)
  }

  /** Opens a new chat whose first message is still being sent. */
  const openWaiting = (key: string) => {
    setEditing(null)
    setRequestKey(newKey())
    keepNewChat.current = conversationId !== null
    setNewChat(key)
    onConversationChange(null)
  }

  const setErrorOf = (key: string, error: unknown) =>
    setErrors((current) => ({ ...current, [key]: error }))
  const updatePending = (key: string, change: Partial<PendingRequest>) =>
    setPendings((current) =>
      current.map((item) => (item.chat === key ? { ...item, ...change } : item)),
    )
  const dropPending = (key: string) =>
    setPendings((current) => current.filter((item) => item.chat !== key))

  // A request of the open chat without a stand-in message, such as "Edit again". Someone who moved
  // to another chat meanwhile stays there. False when it failed: the error shows in its chat.
  const sendHere = async (request: () => Promise<{ conversationId: string }>): Promise<boolean> => {
    const key = viewed
    setErrorOf(key, undefined)
    setSendingIn((current) => [...current, key])
    try {
      const started = await request()
      refreshCredits()
      if (viewing.current === key) onConversation(started.conversationId)
      return true
    } catch (error) {
      setErrorOf(key, error)
      return false
    } finally {
      setSendingIn((current) => current.filter((item) => item !== key))
    }
  }

  // Each waiting message goes once its own files are up, whichever chat is open.
  const flushPendings = useRef<() => void>(() => undefined)
  flushPendings.current = () => {
    for (const request of pendings) {
      const key = request.chat
      const files = attachments.heldBy(key)
      if (request.sent || request.failed || files.some((file) => file.status === 'uploading'))
        continue
      // The failed upload has said so itself.
      if (files.some((file) => file.status === 'failed')) {
        updatePending(key, { failed: {} })
        continue
      }
      updatePending(key, { sent: true })
      const ids = files.flatMap((file) => (file.uploaded ? [file.uploaded.id] : []))
      message
        .mutateAsync({ ...request.input, ...(ids.length ? { attachmentIds: ids } : {}) })
        .then((started) => {
          if (!request.input.conversationId)
            moveDraft(user?.id, brandId, key, started.conversationId)
          // The message stays on screen, in the chat it went to, until the turn itself shows.
          updatePending(key, { landed: started })
          refreshCredits()
          // Someone who moved to another chat meanwhile stays there.
          if (viewing.current === key) onConversation(started.conversationId)
        })
        .catch((error: unknown) => {
          updatePending(key, { failed: { error } })
          if (viewing.current !== key)
            toast.error({
              title: errorMessage(error, t('form.startError')),
              description: request.text || request.templateName,
            })
        })
    }
  }
  useEffect(() => {
    flushPendings.current()
  }, [pendings, attachments.all])

  // A sent message and its files give way to the turn once it shows, or once nobody looks.
  useEffect(() => {
    for (const { chat: key, landed } of pendings) {
      if (!landed) continue
      const open = landed.conversationId === conversationId
      if (open && !chatFailed && !turns.some((turn) => turn.id === landed.id)) continue
      attachments.consumeHeld(key)
      dropPending(key)
    }
  }, [pendings, conversationId, turns, chatFailed])

  useEffect(() => {
    if (watchedPages) rememberChosenPages(user?.id, brandId, watchedPages)
  }, [watchedPages, user?.id, brandId])

  // What was typed and not sent stays with its chat: back when the chat is opened again, gone
  // once sent. Not while an answer is being edited, which has its own words.
  // A new chat being sent keeps its own draft, which follows it once it has an id.
  const draftChat = conversationId ?? (pending ? newChat : null)
  const restoringDraft = useRef(false)
  useEffect(() => {
    if (editing) return
    const saved = readDraft(user?.id, brandId, draftChat)
    // Unchanged, the box fires no change, so there is nothing to skip.
    if ((form.getFieldValue(['brief', TOPIC_KEY]) ?? '') === saved) return
    restoringDraft.current = true
    form.setFieldValue(['brief', TOPIC_KEY], saved)
    // Only on another chat: the typing itself is saved below.
  }, [user?.id, brandId, draftChat])
  const typed: string = watchedBrief?.[TOPIC_KEY] ?? ''
  useEffect(() => {
    // The text just put back is the chat's own; what was in the box before belongs to the last one.
    if (restoringDraft.current) {
      restoringDraft.current = false
      return
    }
    if (editing) return
    rememberDraft(user?.id, brandId, draftChat, typed)
  }, [typed])

  // A message that could not be sent goes back in the composer of its chat, with its files, so it
  // can be fixed and sent again; what was typed since stays below it.
  const failedHere = pending?.failed ? pending : null
  useEffect(() => {
    if (!failedHere) return
    const { chat: key, input, failed } = failedHere
    const since = editing ? '' : (form.getFieldValue(['brief', TOPIC_KEY]) ?? '').trim()
    const text = [input.brief[TOPIC_KEY], since].filter(Boolean).join('\n')
    if (!input.conversationId) rememberDraft(user?.id, brandId, key, '')
    rememberDraft(user?.id, brandId, input.conversationId ?? null, text)
    attachments.restoreHeld(key)
    dropPending(key)
    setErrorOf(key, failed?.error)
    setEditing(null)
    setTemplateKey(failedHere.templateKey)
    // The same key keeps a retry from sending it twice.
    setRequestKey(input.idempotencyKey)
    form.setFieldValue('brief', { ...input.brief, [TOPIC_KEY]: text })
  }, [failedHere])

  // A turn sent for approval made a post: Planning shows it from now on.
  useEffect(() => {
    let created = false
    let finished = false
    for (const turn of turns) {
      const before = statuses.current.get(turn.id)
      if (before && before !== 'succeeded' && turn.status === 'succeeded' && turn.contentId)
        created = true
      if (before && before !== turn.status && !unfinished(turn)) finished = true
      statuses.current.set(turn.id, turn.status)
    }
    if (created) onCreated()
    if (finished) refreshCredits()
  }, [turns, onCreated, refreshCredits])

  const stopRunning = () => {
    if (!runningTurn || stop.isPending) return
    stop.mutate(
      { brandId, generationId: runningTurn.id },
      { onError: (error) => toast.error({ title: errorMessage(error, t('chat.stopError')) }) },
    )
  }

  // The answer being edited may have scrolled away; its start is what the edit is about.
  const showEditing = () => {
    if (!editing) return
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const answer = list.current?.querySelector(`[data-turn-answer="${editing.id}"]`)
    answer?.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' })
    const card = answer?.querySelector<HTMLElement>('[data-turn-card]')
    if (!card) return
    // Dropped and measured first, so a second click plays it again.
    window.clearTimeout(flashTimer.current)
    card.classList.remove(FLASH_CLASS)
    void card.offsetWidth
    card.classList.add(FLASH_CLASS)
    flashTimer.current = window.setTimeout(() => card.classList.remove(FLASH_CLASS), FLASH_MS)
  }

  const clearEditRequest = useCallback(() => setEditRequestOf(null), [])

  const resetErrors = () => {
    if (sendError) setErrorOf(viewed, undefined)
  }

  /** Sends what the composer holds in work mode. */
  const submit = async () => {
    const values = form.getFieldsValue(true) as ContentWorkValues
    if (!ready || sending || working) return
    // Sending with Enter leaves the account list open over the answer otherwise.
    setTargetsOpen(false)
    const text = values.brief?.[TOPIC_KEY]?.trim() ?? ''
    if (editing) {
      const source = editing
      const key = viewed
      const sent = await sendHere(() =>
        followUp.mutateAsync({
          brandId,
          generationId: source.id,
          idempotencyKey: requestKey,
          instruction: text,
        }),
      )
      // A failed request may still have been received: keep the key, so a retry cannot start two.
      // In another chat by now, the composer holds that chat's words.
      if (!sent || viewing.current !== key) return
      setRequestKey(newKey())
      setEditing(null)
      setTemplateKey(FREEFORM)
      form.setFieldValue('brief', {})
      return
    }
    // A file that did not upload would be left out without a word.
    if (attachments.failed) {
      toast.warning({ title: t('attach.failedPending') })
      return
    }
    const input: StartInput = {
      brandId,
      idempotencyKey: requestKey,
      socialAccountIds: values.pageIds ?? [],
      ...(requestPlatform ? { platform: requestPlatform } : {}),
      ...(templateKey ? { templateKey } : {}),
      brief: Object.fromEntries(
        [TOPIC_KEY, ...extraFields.map((field) => field.key)].map((key) => [
          key,
          values.brief?.[key]?.trim() ?? '',
        ]),
      ),
      ...(conversationId ? { conversationId } : {}),
    }
    // Shown in the chat at once, as in other AI chats, and sent as soon as its files are up (at
    // once without any): no spinner in place of the chat while the API answers.
    resetErrors()
    attachments.hold(viewed)
    rememberDraft(user?.id, brandId, conversationId, '')
    const request: PendingRequest = {
      chat: viewed,
      input,
      text,
      templateKey,
      templateName: template?.name,
      startedAt: Date.now(),
      sent: false,
    }
    setPendings((current) => [...current, request])
    setRequestKey(newKey())
    setTemplateKey(FREEFORM)
    form.setFieldValue('brief', {})
  }

  /** ↑ in an empty box edits the last message, as in other AI chats; true when it did. */
  const editLast = (): boolean => {
    if (editing || working) return false
    const last = [...turns].reverse().find((turn) => turn.kind === 'new')
    if (!last) return false
    setEditRequestOf(last.id)
    return true
  }

  // Not while editing a sent message, nor while a request waits for its own files.
  const canAttach = editing === null && pending === null

  /** Sends each post in turn; one that fails leaves the others sent, and says why. */
  const send = async (entries: AiPostEntry[]) => {
    let done = 0
    let failure: unknown = null
    try {
      for (const entry of entries) {
        try {
          await post.mutateAsync({
            brandId,
            generationId: entry.turn.id,
            intent: entry.intent,
            ...(entry.turn.socialAccountIds.length ? {} : { socialAccountIds: entry.pageIds }),
            ...(entry.scheduledAt ? { scheduledAt: entry.scheduledAt } : {}),
            ...(entry.tiktok ? { tiktok: entry.tiktok } : {}),
          })
          done += 1
        } catch (error) {
          failure ??= error
        }
      }
    } finally {
      setPublishing(null)
    }
    if (done) onCreated()
    if (failure && done === 0) {
      toast.error({ title: errorMessage(failure, t('chat.postError')) })
      return
    }
    if (failure) {
      toast.warning({
        title: t('posts.partial', {
          done,
          count: entries.length,
          error: errorMessage(failure, t('chat.postError')),
        }),
      })
      return
    }
    if (entries.length > 1) {
      toast.success({ title: t('posts.done', { count: done }) })
      return
    }
    const intent = entries[0]!.intent
    toast.success({
      title: t(
        intent === 'publish_now'
          ? 'chat.published'
          : intent === 'draft'
            ? 'post.drafted'
            : intent === 'schedule'
              ? 'post.scheduled'
              : intent === 'approval_schedule'
                ? 'post.submittedSchedule'
                : 'chat.submitted',
      ),
    })
  }

  const actions: AiTurnActions = {
    onUse: (turn, scheduledAt) => {
      const captions = turn.suggestion?.captions ?? {}
      const general = turn.socialAccountIds.length ? undefined : captions[AI_GENERAL_CAPTION_KEY]
      // Made without Pages: one Page is simply used, and with several the post screen asks. An
      // earlier turn of the chat may be for the other network.
      const ids =
        general === undefined
          ? turn.socialAccountIds
          : soleOf(pages.filter((page) => page.platform === turn.platform))
      onUseSuggestion({
        generationId: turn.id,
        platform: turn.platform,
        socialAccountIds: ids,
        captions:
          general === undefined ? captions : Object.fromEntries(ids.map((id) => [id, general])),
        ...(general === undefined ? {} : { generalCaption: general }),
        images: (turn.suggestion?.images ?? []).map(({ id, url, name, type }) => ({
          id,
          url,
          name,
          type: type === 'video' ? 'video' : 'image',
        })),
        format: turn.format ?? null,
        ...(scheduledAt ? { scheduledAt } : {}),
      })
    },
    // Publishing straight away is asked once more; the rest goes at once.
    onPost: (entry) => {
      if (entry.intent === 'publish_now') setPublishing([entry])
      else void send([entry])
    },
    onPostAll: (entries) => {
      if (entries.some((entry) => entry.intent === 'publish_now')) setPublishing(entries)
      else void send(entries)
    },
    // A message of its own, for that post's accounts: the lead remakes it to the rules.
    onFixFormat: (turn) => {
      if (sending || working) return
      void sendHere(() =>
        remake.mutateAsync({ brandId, generationId: turn.id, idempotencyKey: newKey() }),
      )
    },
    // The plan's posts are made one after another, as those of a split request.
    onWritePlan: (turn) =>
      sending || working
        ? Promise.resolve(false)
        : sendHere(() =>
            writePlan.mutateAsync({ brandId, generationId: turn.id, idempotencyKey: newKey() }),
          ),
    onAnotherIdea: (turn) => {
      if (sending || working) return
      void sendHere(() =>
        followUp.mutateAsync({ brandId, generationId: turn.id, idempotencyKey: newKey() }),
      )
    },
    onConvert: (turn, platform, socialAccountIds) => {
      if (sending || working) return
      void sendHere(() =>
        convert.mutateAsync({
          brandId,
          generationId: turn.id,
          idempotencyKey: newKey(),
          platform,
          socialAccountIds,
          instruction: t('convert.request', { platform: PLATFORM_META[platform].name }),
        }),
      )
    },
    onEdit: (turn) => {
      setEditing(turn)
      setRequestKey(newKey())
      form.setFieldValue(['brief', TOPIC_KEY], '')
    },
    onFeedback: (turn, rating) => {
      feedback.mutate(
        { brandId, generationId: turn.id, rating },
        {
          onError: (error) => toast.error({ title: errorMessage(error, t('chat.feedbackError')) }),
        },
      )
    },
    // A message of its own in the chat, for the Pages of that turn: the lead keeps its media.
    onWriteCaptions: (turn) => {
      if (sending || working) return
      void sendHere(() =>
        start.mutateAsync({
          brandId,
          idempotencyKey: newKey(),
          socialAccountIds: turn.socialAccountIds,
          platform: turn.platform,
          brief: { [TOPIC_KEY]: t('chat.writeCaptionsRequest') },
          ...(conversationId ? { conversationId } : {}),
        }),
      )
    },
    // Like a new request typed in the composer, with the Pages and options chosen now, but with
    // the request's own template, other fields and files. It takes the place of the request and
    // of every turn after it, as in ChatGPT: those leave the chat and what the AI reads.
    onResend: async (turn, text, key) => {
      if (sending || working) return false
      const values = form.getFieldsValue(true) as ContentWorkValues
      // The same key keeps a retry from sending it twice.
      return sendHere(() =>
        start.mutateAsync({
          brandId,
          idempotencyKey: key,
          socialAccountIds: values.pageIds ?? [],
          ...(requestPlatform ? { platform: requestPlatform } : {}),
          ...(turn.templateKey ? { templateKey: turn.templateKey } : {}),
          brief: { ...turn.brief, [TOPIC_KEY]: text },
          ...(conversationId ? { conversationId, replacesGenerationId: turn.id } : {}),
          ...(turn.attachments.length
            ? { attachmentIds: turn.attachments.map((file) => file.id) }
            : {}),
        }),
      )
    },
    onOpenContent,
  }

  const renderTurn = (turn: AiGeneration): ReactNode => (
    <AiChatTurn
      key={turn.id}
      brandId={brandId}
      turn={turn}
      pages={pages}
      templates={templates.data}
      canPublishDirect={availability?.canPublishDirect ?? false}
      busy={sending || working || post.isPending}
      editing={editing?.id === turn.id}
      actions={actions}
      openEditor={editRequestOf === turn.id}
      onEditorOpened={clearEditRequest}
      latestPlan={turn.id === latestPlanId}
    />
  )

  const pendingNode =
    showPending && pending ? (
      <PendingTurn
        text={pending.text}
        templateName={pending.templateName}
        files={attachments.heldBy(pending.chat)}
        startedAt={pending.startedAt}
      />
    ) : null

  /** What a new chat offers in work mode: the steps to a first post, goals, starters and fields. */
  const hero = (
    <div className="grid justify-items-center gap-1 text-center">
      {availability ? (
        <GettingStarted
          hasProfile={availability.hasProfile}
          pagesPicked={(watchedPages ?? []).length > 0}
          soleAccount={pages.length === 1}
          historyDays={availability.historyDays}
          onProfile={() => setSettingsOpen(true)}
          onPages={() => setTargetsOpen(true)}
          onRequest={focusComposer}
        />
      ) : null}
      <GoalChips
        templates={templates.data}
        loading={templates.isPending}
        selected={templateKey}
        onSelect={setTemplateKey}
      />
      {template?.description ? (
        <p className="mt-2 text-body-sm text-text-tertiary">{template.description}</p>
      ) : null}
      {templateKey === FREEFORM ? (
        <div
          className="mt-4 grid w-full max-w-[340px] gap-2"
          role="group"
          aria-label={t('hero.startersLabel')}
        >
          {STARTERS.map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                form.setFieldValue(['brief', TOPIC_KEY], t(`hero.starters.${key}`))
                focusComposer()
              }}
              className="rounded-lg border border-border-subtle bg-bg-surface px-3 py-2 text-start text-body-sm text-text-secondary transition-colors hover:border-ai-300 hover:text-ai-700 focus-visible:focus-ring"
            >
              {t(`hero.starters.${key}`)}
            </button>
          ))}
        </div>
      ) : null}
      {extraFields.length ? (
        <div className="mt-4 grid w-full max-w-[340px] text-start">
          {extraFields.map((field) => (
            <Form.Item
              key={`${templateKey}-${field.key}`}
              name={['brief', field.key]}
              label={field.label}
            >
              <Input maxLength={2000} placeholder={field.placeholder} />
            </Form.Item>
          ))}
        </div>
      ) : null}
    </div>
  )

  /** What stands before the chat in work mode: no account to post to, or the first-run profile. */
  const blocker: ReactNode = !availability ? null : pages.length === 0 ? (
    <AiNoAccounts availability={availability} onLeave={onLeave} />
  ) : availability.needsOnboarding && !onboarded && onboardingPage ? (
    <AiOnboarding brandId={brandId} onFinished={() => setOnboarded(true)} />
  ) : null

  /** Above the message box in work mode: the accounts, or the answer being edited. */
  const composerTop: ReactNode = !availability ? null : editing ? (
    <div className="mb-2 flex items-center gap-2 rounded-lg bg-ai-50 px-3 py-1 text-label-sm text-ai-700">
      <button
        type="button"
        title={t('chat.showEditing')}
        onClick={showEditing}
        className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-sm text-start hover:underline focus-visible:focus-ring"
      >
        <IconEdit aria-hidden className="shrink-0" />
        <span className="min-w-0 flex-1 truncate">{t('chat.editing')}</span>
      </button>
      <button
        type="button"
        aria-label={t('chat.cancelEdit')}
        onClick={() => setEditing(null)}
        className="flex size-5 items-center justify-center rounded-full hover:bg-ai-100 focus-visible:focus-ring"
      >
        <IconClose aria-hidden />
      </button>
    </div>
  ) : (
    // One account is simply the one posted to: no picker, the field stays for its value.
    <Form.Item name="pageIds" noStyle hidden={pages.length === 1}>
      <TargetsField pages={pages} open={targetsOpen} onOpenChange={setTargetsOpen} />
    </Form.Item>
  )

  const composerError: ReactNode = sendError ? (
    creditsGone && availability ? (
      <AiCreditsEmpty
        whose={creditsGone}
        resetDate={formatDate(availability.creditsResetAt, i18n.language)}
      />
    ) : (
      <Alert variant="soft" tone="error" title={errorMessage(sendError, t('form.startError'))} />
    )
  ) : null

  const dialogs = (
    <>
      {settingsOpen ? (
        <AiSettingsModal brandId={brandId} onClose={() => setSettingsOpen(false)} />
      ) : null}
      <ConfirmDialog
        open={publishing !== null}
        tone="primary"
        icon={<IconSendLine aria-hidden className="text-ai-600" />}
        title={
          (publishing?.length ?? 0) > 1 ? t('posts.confirmTitle') : t('chat.confirmPublishTitle')
        }
        description={t(
          (publishing?.length ?? 0) > 1
            ? 'posts.confirmDescription'
            : 'chat.confirmPublishDescription',
          {
            pages: (publishing ?? [])
              .filter((entry) => entry.intent === 'publish_now')
              .flatMap((entry) => entry.pageIds)
              .map((id) => pages.find((page) => page.id === id)?.name ?? t('chat.unknownPage'))
              .join(', '),
          },
        )}
        confirmLabel={(publishing?.length ?? 0) > 1 ? t('posts.confirm') : t('chat.publishNow')}
        cancelLabel={t('modal.cancel')}
        loading={post.isPending}
        onConfirm={() => {
          if (publishing) void send(publishing)
        }}
        onClose={() => setPublishing(null)}
      />
    </>
  )

  return {
    enabled,
    availability,
    form,
    initialValues: {
      pageIds: initialPage ? [initialPage.id] : rememberedPages,
      brief: {},
    } satisfies ContentWorkValues,
    chat,
    turns,
    renderTurn,
    pendingNode,
    showPending,
    hero,
    blocker,
    composerTop,
    composerError,
    dialogs,
    submit,
    resetErrors,
    ready,
    sending,
    working,
    runningTurn,
    stopRunning,
    stopping: stop.isPending,
    canAttach,
    editing: editing !== null,
    topicRequired,
    editLast,
    openSettings: () => setSettingsOpen(true),
    waiting,
    startNew,
    openWaiting,
    closeTargets: () => setTargetsOpen(false),
  }
}

export type ContentWork = ReturnType<typeof useContentWork>

function GoalChips({
  templates,
  loading,
  selected,
  onSelect,
}: {
  templates: AiTemplateOption[] | undefined
  loading: boolean
  selected: string
  onSelect: (key: string) => void
}) {
  const { t } = useTranslation('aiContent')
  if (loading) return <Spin />
  if (!templates?.length) return null
  const chip = (key: string, label: ReactNode) => (
    <button
      key={key || 'freeform'}
      type="button"
      aria-pressed={selected === key}
      onClick={() => onSelect(key)}
      className={
        'inline-flex items-center gap-2 rounded-full border px-3 py-1 text-label-sm shadow-xs transition-colors focus-visible:focus-ring ' +
        (selected === key
          ? 'border-ai-400 bg-ai-50 text-ai-700'
          : 'border-ai-100 bg-bg-surface text-text-secondary hover:border-ai-300 hover:text-text-primary')
      }
    >
      <AiMark className="w-[14px]" />
      {label}
    </button>
  )
  return (
    <div className="flex flex-wrap justify-center gap-2" role="group" aria-label={t('form.goal')}>
      {chip(FREEFORM, t('form.freeform'))}
      {templates.map((item) => chip(item.key, item.name))}
    </div>
  )
}

/** The account chips as a Form control. */
function TargetsField({
  pages,
  open,
  onOpenChange,
  value = [],
  onChange,
}: {
  pages: AiAvailability['pages']
  open: boolean
  onOpenChange: (open: boolean) => void
  value?: string[]
  onChange?: (value: string[]) => void
}) {
  return (
    <ComposerTargets
      pages={pages}
      value={value}
      open={open}
      onOpenChange={onOpenChange}
      onChange={(next) => onChange?.(next)}
    />
  )
}

/**
 * Three steps to a first post, each ticked once done, each taking the person where it is done;
 * shown while a chat in work mode is new.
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
    <section
      aria-label={t('start.title')}
      className="mb-4 grid w-full max-w-[340px] gap-2 text-start"
    >
      <h4 className="text-label-sm tracking-[0.04em] text-text-tertiary uppercase">
        {t('start.title')}
      </h4>
      <ol className="grid gap-2">
        {steps.map((step, index) => (
          <li key={step.key}>
            <button
              type="button"
              onClick={step.onClick}
              className="flex w-full items-start gap-3 rounded-lg border border-border-subtle bg-bg-surface px-3 py-2 text-start transition-colors hover:border-ai-300 focus-visible:focus-ring"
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
      <p className="text-caption text-text-tertiary">{t('start.kept', { count: historyDays })}</p>
    </section>
  )
}
