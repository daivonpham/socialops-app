import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ClipboardEvent,
  type DragEvent,
  type ReactNode,
  type KeyboardEvent,
} from 'react'
import { useTranslation } from 'react-i18next'
import { isApiErrorCode } from '@/shared/api/errors'
import { useAuth } from '@/shared/auth'
import { PHONE_QUERY, useApiErrorMessage, useMediaQuery } from '@/shared/hooks'
import { formatDate } from '@/shared/i18n'
import {
  Alert,
  ConfirmDialog,
  Form,
  IconArrowDownLight,
  IconAttach,
  IconClose,
  IconCompose,
  IconEdit,
  IconPanelLeftOpen,
  IconSendLine,
  IconSendSolid,
  IconStopSolid,
  Input,
  Modal,
  SectionError,
  Spin,
  Textarea,
  useToast,
} from '@/shared/ui'
import {
  AI_GENERAL_CAPTION_KEY,
  useAiConversation,
  useAiTemplates,
  useFollowUpAiGeneration,
  useRemakeAiPost,
  useRefreshAiAvailability,
  usePostAiSuggestion,
  useSendAiMessage,
  useStartAiGeneration,
  useStopAiGeneration,
  useAiFeedback,
  type AiAvailability,
  type AiGeneration,
  type AiPlatform,
  type AiSuggestionHandoff,
  type AiTemplateOption,
} from '../api'
import {
  moveDraft,
  readAutoSubmit,
  readChosenPages,
  readDraft,
  readOpenChat,
  rememberAutoSubmit,
  rememberChosenPages,
  rememberDraft,
  rememberOpenChat,
} from '../model/chatMemory'
import { AiSidebar } from './AiSidebar'
import { AiChatTurn, type AiPostEntry, type AiTurnActions } from './AiChatTurn'
import { AiMark } from './AiMark'
import assistantBackground from '@/assets/ai/assistant-background.svg'
import assistantRobot from '@/assets/ai/assistant-robot.svg'
import { AiCreditsEmpty } from './AiCreditsEmpty'
import { AiOnboarding } from './AiOnboarding'
import { AiSettingsModal, type AiSettingsTab } from './AiSettingsModal'
import { ComposerTargets } from './ComposerTargets'
import { PendingTurn } from './PendingTurn'
import {
  AttachButton,
  AttachmentList,
  filesFromClipboard,
  pastesAsFile,
  useAttachments,
} from './ComposerAttachments'

const FREEFORM = ''
/** The request typed in the composer; templates add their own fields beside it. */
const TOPIC_KEY = 'topic'
/** Requests a new chat offers to start from, as other AI chats do. */
const STARTERS = ['product', 'promotion', 'montage', 'frames'] as const
/** Scrolled up further than this, the chat offers a way back to its end. */
const SCROLL_AWAY_PX = 200

type Values = {
  pageIds: string[]
  brief: Record<string, string>
  autoSubmit: boolean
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

/**
 * Two panels like a chat assistant: on the left the chats, Pages, options and Brand profile, which
 * folds to icons; on the right the open chat and the composer the request is typed into. Each request
 * is a turn; without "Send for approval" it ends as a suggestion with its own actions.
 */
export function AiCreateModal({
  brandId,
  platform: startPlatform,
  availability,
  defaultPageId,
  onOpenContent,
  onUseSuggestion,
  onCreated,
  onClose,
}: {
  brandId: string
  /** The network the chat starts on; picking an account of another network moves it there. */
  platform: AiPlatform
  availability: AiAvailability
  defaultPageId?: string
  onOpenContent: (contentId: string, platform: AiPlatform) => void
  onUseSuggestion: (suggestion: AiSuggestionHandoff) => void
  onCreated: () => void
  onClose: () => void
}) {
  const { t, i18n } = useTranslation('aiContent')
  const errorMessage = useApiErrorMessage('aiContent')
  const toast = useToast()
  const { user } = useAuth()
  const refreshCredits = useRefreshAiAvailability(brandId)
  const templates = useAiTemplates(brandId)
  const message = useSendAiMessage()
  const start = useStartAiGeneration()
  const followUp = useFollowUpAiGeneration()
  const remake = useRemakeAiPost()
  const post = usePostAiSuggestion()
  const [form] = Form.useForm<Values>()
  const [templateKey, setTemplateKey] = useState(FREEFORM)
  const [requestKey, setRequestKey] = useState(newKey)
  const [settingsTab, setSettingsTab] = useState<AiSettingsTab | null>(null)
  const [targetsOpen, setTargetsOpen] = useState(false)
  // With no account of the network asked for, the chat starts on one that has some.
  const [startNetwork] = useState<AiPlatform>(() =>
    availability.pages.some((page) => page.platform === startPlatform)
      ? startPlatform
      : (availability.pages[0]?.platform ?? startPlatform),
  )
  // Answered in this sitting; availability catches up behind it.
  const [onboarded, setOnboarded] = useState(false)
  const [collapsed, setCollapsed] = useState(false)
  // A phone shows the chat; the column of chats, Pages and options opens over it on demand.
  const phone = useMediaQuery(PHONE_QUERY)
  const [phoneSidebarOpen, setPhoneSidebarOpen] = useState(false)
  const [conversationId, setConversationId] = useState(() => readOpenChat(user?.id, brandId))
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
  const chat = useAiConversation(brandId, conversationId)
  const attachments = useAttachments(brandId)
  const list = useRef<HTMLDivElement>(null)
  const flashTimer = useRef<number | undefined>(undefined)
  const composer = useRef<HTMLDivElement>(null)
  const statuses = useRef(new Map<string, AiGeneration['status']>())
  // Every account, of every network: a request may go to several.
  const pages = availability.pages
  const startPages = useMemo(
    () => pages.filter((page) => page.platform === startNetwork),
    [pages, startNetwork],
  )
  // The first-run profile reads a Facebook Page's posts, so it needs one.
  const onboardingPage =
    (startNetwork === 'facebook' ? initialPageOf(startPages, defaultPageId) : undefined) ??
    pages.find((page) => page.platform === 'facebook')
  const turns = chat.data?.turns ?? []
  const pending =
    pendings.find((item) => (item.landed?.conversationId ?? item.chat) === viewed) ?? null
  // One request at a time in a chat, the one waiting for its files included.
  const runningTurn = turns.find(unfinished)
  const working = runningTurn !== undefined || (pending !== null && !pending.failed)
  const stop = useStopAiGeneration()
  const feedback = useAiFeedback()
  // ↑ in an empty composer opens the last message for editing; Ctrl/Cmd+K the chat search.
  const [editRequestOf, setEditRequestOf] = useState<string | null>(null)
  const [searchRequest, setSearchRequest] = useState(0)
  // Scrolled up to read, the chat shows a way back down instead of jumping there.
  const [awayFromEnd, setAwayFromEnd] = useState(false)
  const showPending =
    pending !== null && !pending.failed && !turns.some((turn) => turn.id === pending.landed?.id)
  const chatFailed = chat.isError
  const viewing = useRef(viewed)
  viewing.current = viewed
  const waiting = useMemo(
    () =>
      pendings
        .filter((item) => !item.landed)
        .map((item) => ({
          id: item.chat,
          title: item.text || item.templateName || '',
          isNew: !item.input.conversationId,
          failed: item.failed !== undefined,
        })),
    [pendings],
  )
  const template = templates.data?.find((item) => item.key === templateKey)
  const extraFields = (template?.briefFields ?? []).filter((field) => field.key !== TOPIC_KEY)
  // With a template's own fields to fill, the composer only adds detail.
  const topicRequired = extraFields.length === 0 || editing !== null
  // One Page is simply used; otherwise the Page Planning is filtered to, or none yet.
  const initialPage = initialPageOf(startPages, defaultPageId)
  // Without either, the Pages chosen last time, of those still usable.
  const [rememberedPages] = useState(() =>
    readChosenPages(user?.id, brandId).filter((id) => pages.some((page) => page.id === id)),
  )
  // No error messages here: the send button stays off until the request is complete.
  const watchedPages = Form.useWatch('pageIds', form)
  const watchedAutoSubmit = Form.useWatch('autoSubmit', form)
  const watchedBrief = Form.useWatch('brief', form)
  // The networks of the chosen accounts: with one, the request names it; with several, the AI
  // makes a post for each. "Send for approval" sends only Facebook posts by itself.
  const chosenNetworks = [
    ...new Set(
      (watchedPages ?? []).flatMap((id) => pages.find((page) => page.id === id)?.platform ?? []),
    ),
  ]
  const requestPlatform: AiPlatform | undefined =
    chosenNetworks.length > 1 ? undefined : (chosenNetworks[0] ?? startNetwork)
  const canAutoSubmit = chosenNetworks.includes('facebook')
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

  const setErrorOf = (chat: string, error: unknown) =>
    setErrors((current) => ({ ...current, [chat]: error }))
  const updatePending = (chat: string, change: Partial<PendingRequest>) =>
    setPendings((current) =>
      current.map((item) => (item.chat === chat ? { ...item, ...change } : item)),
    )
  const dropPending = (chat: string) =>
    setPendings((current) => current.filter((item) => item.chat !== chat))

  // A request of the open chat without a stand-in message, such as "Edit again". Someone who moved
  // to another chat meanwhile stays there. False when it failed: the error shows in its chat.
  const sendHere = async (request: () => Promise<{ conversationId: string }>): Promise<boolean> => {
    const chat = viewed
    setErrorOf(chat, undefined)
    setSendingIn((current) => [...current, chat])
    try {
      const started = await request()
      refreshCredits()
      if (viewing.current === chat) setConversationId(started.conversationId)
      return true
    } catch (error) {
      setErrorOf(chat, error)
      return false
    } finally {
      setSendingIn((current) => current.filter((item) => item !== chat))
    }
  }

  // Each waiting message goes once its own files are up, whichever chat is open.
  const flushPendings = useRef<() => void>(() => undefined)
  flushPendings.current = () => {
    for (const request of pendings) {
      const { chat } = request
      const files = attachments.heldBy(chat)
      if (request.sent || request.failed || files.some((file) => file.status === 'uploading'))
        continue
      // The failed upload has said so itself.
      if (files.some((file) => file.status === 'failed')) {
        updatePending(chat, { failed: {} })
        continue
      }
      updatePending(chat, { sent: true })
      const ids = files.flatMap((file) => (file.uploaded ? [file.uploaded.id] : []))
      message
        .mutateAsync({ ...request.input, ...(ids.length ? { attachmentIds: ids } : {}) })
        .then((started) => {
          if (!request.input.conversationId)
            moveDraft(user?.id, brandId, chat, started.conversationId)
          // The message stays on screen, in the chat it went to, until the turn itself shows.
          updatePending(chat, { landed: started })
          refreshCredits()
          // Someone who moved to another chat meanwhile stays there.
          if (viewing.current === chat) setConversationId(started.conversationId)
        })
        .catch((error: unknown) => {
          updatePending(chat, { failed: { error } })
          if (viewing.current !== chat)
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
    for (const { chat, landed } of pendings) {
      if (!landed) continue
      const open = landed.conversationId === conversationId
      if (open && !chatFailed && !turns.some((turn) => turn.id === landed.id)) continue
      attachments.consumeHeld(chat)
      dropPending(chat)
    }
  }, [pendings, conversationId, turns, chatFailed])

  // Sending for approval needs a Facebook Page, so taking the last one away turns it off, and
  // choosing one again brings back what the person left it at.
  useEffect(() => {
    const wanted = canAutoSubmit && readAutoSubmit(user?.id, brandId)
    if (Boolean(form.getFieldValue('autoSubmit')) !== wanted)
      form.setFieldValue('autoSubmit', wanted)
  }, [canAutoSubmit, form, user?.id, brandId])

  useEffect(() => {
    if (watchedPages) rememberChosenPages(user?.id, brandId, watchedPages)
  }, [watchedPages, user?.id, brandId])

  // Reopening lands where the dialog was closed (D14).
  useEffect(
    () => rememberOpenChat(user?.id, brandId, conversationId),
    [user?.id, brandId, conversationId],
  )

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
    const { chat, input, failed } = failedHere
    const since = editing ? '' : (form.getFieldValue(['brief', TOPIC_KEY]) ?? '').trim()
    const text = [input.brief[TOPIC_KEY], since].filter(Boolean).join('\n')
    if (!input.conversationId) rememberDraft(user?.id, brandId, chat, '')
    rememberDraft(user?.id, brandId, input.conversationId ?? null, text)
    attachments.restoreHeld(chat)
    dropPending(chat)
    setErrorOf(chat, failed?.error)
    setEditing(null)
    setTemplateKey(failedHere.templateKey)
    // The same key keeps a retry from sending it twice.
    setRequestKey(input.idempotencyKey)
    form.setFieldValue('brief', { ...input.brief, [TOPIC_KEY]: text })
  }, [failedHere])

  // Ctrl/Cmd+K opens the chat search, as in other AI chats.
  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key.toLowerCase() !== 'k' || !(event.metaKey || event.ctrlKey)) return
      event.preventDefault()
      if (phone) setPhoneSidebarOpen(true)
      else setCollapsed(false)
      setSearchRequest((count) => count + 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [phone])

  // A remembered chat that has since expired opens as a new one.
  useEffect(() => {
    if (chat.isError && isApiErrorCode(chat.error, 'RESOURCE_NOT_FOUND')) setConversationId(null)
  }, [chat.isError, chat.error])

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

  // The newest turn stays in view.
  const lastTurn = turns.at(-1)
  useEffect(() => {
    const element = list.current
    if (element) element.scrollTop = element.scrollHeight
    setAwayFromEnd(false)
  }, [turns.length, lastTurn?.status, conversationId, showPending])
  const onListScroll = () => {
    const element = list.current
    if (!element) return
    setAwayFromEnd(element.scrollHeight - element.scrollTop - element.clientHeight > SCROLL_AWAY_PX)
  }
  const toEnd = () => {
    const element = list.current
    if (!element) return
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    element.scrollTo({ top: element.scrollHeight, behavior: calm ? 'auto' : 'smooth' })
  }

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

  /** Opens a chat, a new one that is still being sent, or a blank one. */
  const openChat = (id: string | null) => {
    const unsent = pendings.some((item) => item.chat === id && !item.input.conversationId)
    setEditing(null)
    // A key kept for a retry belongs to the chat being left.
    setRequestKey(newKey())
    setConversationId(unsent ? null : id)
    if (unsent && id) setNewChat(id)
    else if (id === null) setNewChat(newKey())
    setPhoneSidebarOpen(false)
  }

  const submit = async (values: Values) => {
    if (!ready || sending || working) return
    // Sending with Enter leaves the account list open over the answer otherwise.
    setTargetsOpen(false)
    const text = values.brief?.[TOPIC_KEY]?.trim() ?? ''
    if (editing) {
      const source = editing
      const chat = viewed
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
      if (!sent || viewing.current !== chat) return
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
      socialAccountIds: values.pageIds,
      ...(requestPlatform ? { platform: requestPlatform } : {}),
      ...(templateKey ? { templateKey } : {}),
      brief: Object.fromEntries(
        [TOPIC_KEY, ...extraFields.map((field) => field.key)].map((key) => [
          key,
          values.brief?.[key]?.trim() ?? '',
        ]),
      ),
      autoSubmit: canAutoSubmit && values.autoSubmit,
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

  // Enter sends and Shift+Enter starts a new line. An Enter that confirms what an input method
  // is composing belongs to it (keyCode 229 is how Safari reports the last one).
  const sendOnEnter = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    // Escape stops the answer being written, rather than closing the dialog.
    if (event.key === 'Escape' && runningTurn) {
      event.preventDefault()
      event.stopPropagation()
      stopRunning()
      return
    }
    // ↑ in an empty box edits the last message, as in other AI chats.
    if (event.key === 'ArrowUp' && !event.currentTarget.value && !editing && !working) {
      const last = [...turns].reverse().find((turn) => turn.kind === 'new')
      if (last) {
        event.preventDefault()
        setEditRequestOf(last.id)
      }
      return
    }
    if (event.key !== 'Enter' || event.shiftKey) return
    if (event.nativeEvent.isComposing || event.keyCode === 229) return
    event.preventDefault()
    form.submit()
  }

  // Not while editing a sent message, nor while a request waits for its own files.
  const canAttach = editing === null && pending === null

  // A pasted file or screenshot is attached like a picked one; pasted text stays plain text.
  // While editing a sent message there is nothing to attach to, so the paste is left alone.
  const attachOnPaste = (event: ClipboardEvent<HTMLTextAreaElement>) => {
    if (!canAttach) return
    const files = filesFromClipboard(event.clipboardData)
    if (files.length) {
      event.preventDefault()
      attachments.add(files)
      return
    }
    // Long text becomes a card, as in Claude or ChatGPT; short text goes in the box as typed.
    const data = event.clipboardData
    const text = data && typeof data.getData === 'function' ? data.getData('text/plain') : ''
    if (!pastesAsFile(text, event.currentTarget.value.length)) return
    event.preventDefault()
    attachments.addPasted(text)
  }

  // Files dragged onto the composer are attached the same way. Children fire their own enter and
  // leave, so a count tells when the drag has really left the box.
  const dragDepth = useRef(0)
  const [dragging, setDragging] = useState(false)
  const carriesFiles = (event: DragEvent) => Array.from(event.dataTransfer.types).includes('Files')
  const endDrag = () => {
    dragDepth.current = 0
    setDragging(false)
  }
  const dropTarget = {
    onDragEnter: (event: DragEvent<HTMLDivElement>) => {
      if (!carriesFiles(event)) return
      event.preventDefault()
      dragDepth.current += 1
      setDragging(true)
    },
    onDragOver: (event: DragEvent<HTMLDivElement>) => {
      if (!carriesFiles(event)) return
      event.preventDefault()
      event.dataTransfer.dropEffect = canAttach ? 'copy' : 'none'
    },
    onDragLeave: (event: DragEvent<HTMLDivElement>) => {
      if (!carriesFiles(event)) return
      dragDepth.current -= 1
      if (dragDepth.current <= 0) endDrag()
    },
    onDrop: (event: DragEvent<HTMLDivElement>) => {
      if (!carriesFiles(event)) return
      event.preventDefault()
      endDrag()
      // Nothing to attach to while a sent message is being edited.
      if (canAttach) attachments.add(filesFromClipboard(event.dataTransfer))
    },
  }
  // A file dropped beside the composer would make the browser open it and leave the app.
  const keepDropsInApp = (event: DragEvent<HTMLElement>) => {
    if (carriesFiles(event)) event.preventDefault()
  }

  const resetErrors = () => {
    if (sendError) setErrorOf(viewed, undefined)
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
          : soleOf(availability.pages.filter((page) => page.platform === turn.platform))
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
    onAnotherIdea: (turn) => {
      if (sending || working) return
      void sendHere(() =>
        followUp.mutateAsync({ brandId, generationId: turn.id, idempotencyKey: newKey() }),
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
          autoSubmit: false,
          ...(conversationId ? { conversationId } : {}),
        }),
      )
    },
    // Like a new request typed in the composer, with the Pages and options chosen now, but with
    // the request's own template, other fields and files. It takes the place of the request and
    // of every turn after it, as in ChatGPT: those leave the chat and what the AI reads.
    onResend: async (turn, text, key) => {
      if (sending || working) return false
      const values = form.getFieldsValue(true) as Values
      // The same key keeps a retry from sending it twice.
      return sendHere(() =>
        start.mutateAsync({
          brandId,
          idempotencyKey: key,
          socialAccountIds: values.pageIds,
          ...(requestPlatform ? { platform: requestPlatform } : {}),
          ...(turn.templateKey ? { templateKey: turn.templateKey } : {}),
          brief: { ...turn.brief, [TOPIC_KEY]: text },
          autoSubmit: canAutoSubmit && values.autoSubmit,
          ...(conversationId ? { conversationId, replacesGenerationId: turn.id } : {}),
          ...(turn.attachments.length
            ? { attachmentIds: turn.attachments.map((file) => file.id) }
            : {}),
        }),
      )
    },
    onOpenContent,
  }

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

  const hero = (
    <div className="flex flex-1 flex-col items-center justify-center px-8 py-10 text-center">
      <img src={assistantRobot} alt="" aria-hidden className="h-auto w-[240px]" />
      <h3 className="mt-4 text-heading-2 text-text-primary">{t('hero.title')}</h3>
      <p className="mt-1 text-body-md text-text-secondary">{t('hero.subtitle')}</p>
      <GoalChips
        templates={templates.data}
        loading={templates.isPending}
        selected={templateKey}
        onSelect={setTemplateKey}
      />
      {template?.description ? (
        <p className="mt-3 text-body-sm text-text-tertiary">{template.description}</p>
      ) : null}
      {templateKey === FREEFORM ? (
        <div
          className="mt-6 grid w-full max-w-xl gap-2 sm:grid-cols-2"
          role="group"
          aria-label={t('hero.startersLabel')}
        >
          {STARTERS.map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                form.setFieldValue(['brief', TOPIC_KEY], t(`hero.starters.${key}`))
                composer.current?.querySelector('textarea')?.focus()
              }}
              className="rounded-xl border border-ai-100 bg-bg-surface px-4 py-3 text-start text-body-sm text-text-secondary shadow-xs transition-colors hover:border-ai-300 hover:text-text-primary focus-visible:focus-ring"
            >
              {t(`hero.starters.${key}`)}
            </button>
          ))}
        </div>
      ) : null}
      {extraFields.length ? (
        <div className="mt-6 grid w-full max-w-xl gap-x-4 text-start sm:grid-cols-2">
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

  const body =
    // A new chat that the message just went to loads behind it, without a spinner.
    conversationId && chat.isPending && !showPending ? (
      <div className="flex flex-1 items-center justify-center">
        <Spin size="lg" />
      </div>
    ) : conversationId && chat.isError ? (
      <div className="p-6">
        <SectionError
          title={t('history.chatLoadError')}
          retryLabel={t('progress.tryAgain')}
          onRetry={() => void chat.refetch()}
        />
      </div>
    ) : turns.length || showPending ? (
      // The top padding keeps the first message clear of the dialog's close button.
      <ul
        className="grid content-start gap-6 px-4 pt-4 pb-6 md:px-6 md:pt-12"
        aria-label={t('chat.list')}
      >
        {turns.map((turn) => (
          <AiChatTurn
            key={turn.id}
            brandId={brandId}
            turn={turn}
            pages={pages}
            templates={templates.data}
            canPublishDirect={availability.canPublishDirect}
            busy={sending || working || post.isPending}
            editing={editing?.id === turn.id}
            actions={actions}
            openEditor={editRequestOf === turn.id}
            onEditorOpened={clearEditRequest}
          />
        ))}
        {showPending && pending ? (
          <PendingTurn
            text={pending.text}
            templateName={pending.templateName}
            files={attachments.heldBy(pending.chat)}
            startedAt={pending.startedAt}
          />
        ) : null}
      </ul>
    ) : (
      hero
    )

  return (
    <>
      <Modal
        open
        title={null}
        width={1040}
        fullScreenOnPhone
        padding="none"
        floatingClose
        onClose={onClose}
        footer={null}
      >
        {availability.pages.length === 0 ? (
          <div className="p-8">
            <Alert
              variant="soft"
              tone="info"
              title={t('form.noPages')}
              description={t(
                availability.canManageChannels ? 'form.noPagesAdmin' : 'form.noPagesMember',
              )}
            />
          </div>
        ) : availability.needsOnboarding && !onboarded && onboardingPage ? (
          <AiOnboarding
            brandId={brandId}
            pageId={onboardingPage.id}
            onFinished={(startedChat) => {
              setOnboarded(true)
              if (startedChat) setConversationId(startedChat)
            }}
          />
        ) : (
          <Form<Values>
            form={form}
            layout="vertical"
            requiredMark={false}
            initialValues={{
              pageIds: initialPage ? [initialPage.id] : rememberedPages,
              brief: {},
              autoSubmit: readAutoSubmit(user?.id, brandId),
            }}
            onValuesChange={resetErrors}
            // Every value, including switches in a menu that was never opened.
            onFinish={() => void submit(form.getFieldsValue(true) as Values)}
          >
            <div
              className={
                'relative flex h-[100dvh] flex-col overflow-hidden md:grid md:h-[min(720px,calc(100vh-120px))] md:rounded-2xl ' +
                (collapsed
                  ? 'md:grid-cols-[72px_minmax(0,1fr)]'
                  : 'md:grid-cols-[288px_minmax(0,1fr)]')
              }
            >
              <AiSidebar
                brandId={brandId}
                pages={pages}
                pageIds={watchedPages ?? []}
                hasProfile={availability.hasProfile}
                historyDays={availability.historyDays}
                credits={availability}
                currentId={conversationId ?? (pending ? newChat : null)}
                waiting={waiting}
                collapsed={phone ? false : collapsed}
                phoneOpen={phoneSidebarOpen}
                background={assistantBackground}
                onToggle={() =>
                  phone ? setPhoneSidebarOpen(false) : setCollapsed((value) => !value)
                }
                onPick={openChat}
                onNew={() => openChat(null)}
                onDeleted={(id) => {
                  // A message that never got there goes with its chat, files included.
                  attachments.heldBy(id).forEach((file) => attachments.remove(file.id))
                  dropPending(id)
                  if (id === conversationId) openChat(null)
                }}
                onOpenSettings={(tab) => setSettingsTab(tab ?? 'profile')}
                onPickPages={() => {
                  if (phone) setPhoneSidebarOpen(false)
                  setTargetsOpen(true)
                }}
                onStartTyping={() => composer.current?.querySelector('textarea')?.focus()}
                searchRequest={searchRequest}
              />
              <section
                className="flex min-h-0 min-w-0 flex-1 flex-col bg-bg-surface-subtle"
                onDragOver={keepDropsInApp}
                onDrop={keepDropsInApp}
              >
                {/* A phone's bar: the chats, the title and a new chat; the dialog's close
                    button takes the corner. */}
                {phone ? (
                  <div className="flex shrink-0 items-center gap-1 border-b border-ai-100 bg-ai-50 py-2 ps-2 pe-[56px] md:hidden">
                    <button
                      type="button"
                      aria-label={t('sidebar.expand')}
                      onClick={() => setPhoneSidebarOpen(true)}
                      className="flex size-10 items-center justify-center rounded-lg text-icon-md text-text-secondary hover:bg-bg-surface focus-visible:focus-ring"
                    >
                      <IconPanelLeftOpen aria-hidden />
                    </button>
                    <h2 className="flex min-w-0 flex-1 items-center gap-2 text-heading-4 text-text-primary">
                      <AiMark className="w-[24px] shrink-0" />
                      <span className="truncate">{t('modal.title')}</span>
                    </h2>
                    <button
                      type="button"
                      aria-label={t('history.new')}
                      onClick={() => openChat(null)}
                      className="flex size-10 items-center justify-center rounded-lg text-icon-md text-text-secondary hover:bg-bg-surface focus-visible:focus-ring"
                    >
                      <IconCompose aria-hidden />
                    </button>
                  </div>
                ) : null}
                <div className="relative flex min-h-0 flex-1 flex-col">
                  <div
                    ref={list}
                    onScroll={onListScroll}
                    className="app-scrollbar flex min-h-0 flex-1 flex-col overflow-y-auto"
                  >
                    {body}
                  </div>
                  {awayFromEnd ? (
                    <button
                      type="button"
                      aria-label={t('chat.toEnd')}
                      title={t('chat.toEnd')}
                      onClick={toEnd}
                      className="absolute bottom-3 left-1/2 flex size-10 -translate-x-1/2 items-center justify-center rounded-pill border border-border-subtle p-2 text-[20px] text-text-secondary backdrop-blur-md transition-colors hover:border-ai-300 hover:text-ai-700 focus-visible:focus-ring"
                    >
                      <IconArrowDownLight aria-hidden />
                    </button>
                  ) : null}
                </div>

                <div ref={composer} className="px-3 pt-2 pb-3 md:px-6 md:pb-5">
                  {sendError ? (
                    <div className="mb-3">
                      {creditsGone ? (
                        <AiCreditsEmpty
                          whose={creditsGone}
                          resetDate={formatDate(availability.creditsResetAt, i18n.language)}
                        />
                      ) : (
                        <Alert
                          variant="soft"
                          tone="error"
                          title={errorMessage(sendError, t('form.startError'))}
                        />
                      )}
                    </div>
                  ) : null}
                  <div
                    {...dropTarget}
                    className="relative rounded-xl border border-border-subtle bg-bg-surface px-4 pt-3 pb-2 shadow-xs transition-colors focus-within:border-ai-400"
                  >
                    {dragging && canAttach ? (
                      <div
                        aria-hidden
                        className="pointer-events-none absolute inset-0 z-[1] flex items-center justify-center gap-2 rounded-xl border-2 border-dashed border-ai-400 bg-ai-50/95 text-label-md text-ai-700"
                      >
                        <IconAttach className="text-icon-md" />
                        {t('attach.dropHere')}
                      </div>
                    ) : null}
                    {editing ? null : (
                      <Form.Item name="pageIds" noStyle>
                        <TargetsField
                          pages={availability.pages}
                          open={targetsOpen}
                          onOpenChange={setTargetsOpen}
                        />
                      </Form.Item>
                    )}
                    {editing ? (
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
                      <AttachmentList
                        items={attachments.items}
                        onRemove={attachments.remove}
                        onRetry={attachments.retry}
                        onEditPasted={attachments.editPasted}
                      />
                    )}
                    <Form.Item
                      name={['brief', TOPIC_KEY]}
                      className="!mb-0 [&_textarea]:!resize-none [&_textarea]:!border-0 [&_textarea]:!p-0 [&_textarea]:!shadow-none"
                    >
                      <Textarea
                        className="app-scrollbar"
                        autoSize={{ minRows: 2, maxRows: 6 }}
                        maxLength={2000}
                        onKeyDown={sendOnEnter}
                        onPaste={attachOnPaste}
                        aria-label={t(editing ? 'chat.editLabel' : 'form.topic')}
                        placeholder={
                          editing
                            ? t('chat.editPlaceholder')
                            : topicRequired
                              ? t('form.topicPlaceholder')
                              : t('form.detailPlaceholder')
                        }
                      />
                    </Form.Item>
                    <div className="mt-2 flex items-center justify-between">
                      <AttachButton
                        disabled={attachments.full || !canAttach}
                        onPick={attachments.add}
                      />
                      {runningTurn ? (
                        // While a turn runs, sending gives way to stopping it, as in other AI chats.
                        <StopButton
                          label={t('chat.stop')}
                          loading={stop.isPending}
                          onStop={stopRunning}
                        />
                      ) : (
                        <SendButton
                          label={t('form.submit')}
                          loading={sending}
                          disabled={!ready || working}
                        />
                      )}
                    </div>
                  </div>
                </div>
              </section>
            </div>
          </Form>
        )}
      </Modal>
      {settingsTab ? (
        <AiSettingsModal
          brandId={brandId}
          initialTab={settingsTab}
          posting={{
            autoSubmit: Boolean(watchedAutoSubmit),
            // Kept as the person's way of working; turned off here only while it cannot apply.
            onAutoSubmitChange: (value) => {
              form.setFieldValue('autoSubmit', value)
              rememberAutoSubmit(user?.id, brandId, value)
            },
            // TikTok wants who can see the post and its interactions chosen by a person.
            autoSubmitBlocked: canAutoSubmit
              ? undefined
              : chosenNetworks.includes('tiktok')
                ? t('form.autoSubmitTikTok')
                : t('form.autoSubmitNeedsPage'),
            canPublishDirect: availability.canPublishDirect,
          }}
          onClose={() => setSettingsTab(null)}
        />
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
}

function SendButton({
  label,
  loading,
  disabled,
}: {
  label: string
  loading: boolean
  disabled: boolean
}) {
  return (
    <button
      type="submit"
      aria-label={label}
      title={label}
      disabled={loading || disabled}
      className="flex size-[36px] shrink-0 items-center justify-center rounded-lg bg-action-primary text-icon-md text-text-inverse transition-colors hover:bg-action-primary-hover focus-visible:focus-ring disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-action-primary"
    >
      {loading ? (
        <Spin size="sm" indicator="ring" className="text-text-inverse" />
      ) : (
        <IconSendSolid aria-hidden />
      )}
    </button>
  )
}

function StopButton({
  label,
  loading,
  onStop,
}: {
  label: string
  loading: boolean
  onStop: () => void
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={loading}
      onClick={onStop}
      className="flex size-[36px] shrink-0 items-center justify-center rounded-lg bg-error-600 text-icon-sm text-text-inverse transition-colors hover:bg-error-700 focus-visible:focus-ring disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-error-600"
    >
      {loading ? (
        <Spin size="sm" indicator="ring" className="text-text-inverse" />
      ) : (
        <IconStopSolid aria-hidden />
      )}
    </button>
  )
}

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
  if (loading)
    return (
      <div className="mt-6">
        <Spin />
      </div>
    )
  if (!templates?.length) return null
  const chip = (key: string, label: ReactNode) => (
    <button
      key={key || 'freeform'}
      type="button"
      aria-pressed={selected === key}
      onClick={() => onSelect(key)}
      className={
        'inline-flex items-center gap-2 rounded-full border px-4 py-2 text-label-md shadow-xs transition-colors focus-visible:focus-ring ' +
        (selected === key
          ? 'border-ai-400 bg-ai-50 text-ai-700'
          : 'border-ai-100 bg-bg-surface text-text-secondary hover:border-ai-300 hover:text-text-primary')
      }
    >
      <AiMark className="w-[16px]" />
      {label}
    </button>
  )
  return (
    <div
      className="mt-6 flex flex-wrap justify-center gap-2"
      role="group"
      aria-label={t('form.goal')}
    >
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
