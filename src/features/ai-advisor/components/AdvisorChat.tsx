import {
  useEffect,
  useRef,
  useState,
  type ClipboardEvent,
  type DragEvent,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
} from 'react'
import { useTranslation } from 'react-i18next'
import {
  AttachButton,
  AttachmentList,
  CONTENT_TOPIC_KEY,
  filesFromClipboard,
  pastesAsFile,
  useAttachments,
  useRefreshAiAvailability,
  type AttachmentRules,
  type ContentWork,
} from '@/features/ai-content'
import { isApiErrorCode } from '@/shared/api/errors'
import { useApiErrorMessage } from '@/shared/hooks'
import {
  Form,
  IconArrowDownLight,
  IconAttach,
  IconSendSolid,
  IconStopSolid,
  SectionError,
  Spin,
  Textarea,
  useToast,
} from '@/shared/ui'
import {
  ADVISOR_ATTACHMENTS_MAX,
  ADVISOR_ATTACHMENT_MAX_BYTES,
  ADVISOR_ATTACHMENT_TYPES,
  ADVISOR_MESSAGE_MAX_LENGTH,
  releaseAdvisorFile,
  uploadAdvisorFile,
  useAdvisorConversation,
  useAdvisorTurnFinished,
  useAskAdvisor,
  useStopAdvisorTurn,
  type AdvisorAvailability,
  type AdvisorFile,
} from '../api'
import type { AssistantMode } from '../model/panelMemory'
import { AdvisorTurnView } from './AdvisorTurnView'
import robotHead from '@/assets/ai/advisor-robot-head.svg'

/** Extensions the advisor takes: browsers often leave Office types empty, so the name decides. */
const EXTENSION_TYPES: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  csv: 'text/csv',
  txt: 'text/plain',
}

/** The advisor's files: pictures and documents only, sent to its own endpoints. */
const ADVISOR_RULES: AttachmentRules = {
  max: ADVISOR_ATTACHMENTS_MAX,
  types: Object.fromEntries(
    Object.entries(EXTENSION_TYPES).filter(([, mime]) => ADVISOR_ATTACHMENT_TYPES[mime]),
  ),
  fileMaxBytes: ADVISOR_ATTACHMENT_MAX_BYTES,
  videoMaxBytes: 0,
  upload: (brandId, file, mimeType, signal): Promise<AdvisorFile> =>
    uploadAdvisorFile(brandId, file, mimeType, signal),
  release: releaseAdvisorFile,
}

/** The key the composer's files are held under while a question is on its way. */
const SENDING = 'sending'
/** At or below this share of the month's Credits, the count warns. */
const LOW_CREDITS_SHARE = 0.1
/** Scrolled up further than this, the chat offers a way back to its end. */
const SCROLL_AWAY_PX = 200
/** The content AI's request box takes this much; a question may be longer. */
const WORK_MESSAGE_MAX_LENGTH = 2000

/**
 * The files attached in chat mode. They live with the panel, so opening the chat list, popping
 * out, docking or closing keeps them; another chat starts with none.
 */
export function useChatFiles(brandId: string, conversationId: string | null) {
  const attachments = useAttachments(brandId, ADVISOR_RULES)
  const clearFiles = useRef(attachments.clear)
  clearFiles.current = attachments.clear
  const shown = useRef(conversationId)
  useEffect(() => {
    if (shown.current === conversationId) return
    shown.current = conversationId
    clearFiles.current()
  }, [conversationId])
  return attachments
}

type Files = ReturnType<typeof useAttachments>

const EXAMPLES = ['howTo', 'figures', 'advice'] as const

/**
 * One chat with two modes (`AI_UNIFIED_ASSISTANT_PLAN.md`): questions to the advisor, which reads
 * and advises, and work, where the content AI makes and posts. Both kinds of turn show in the order
 * they were asked; one runs at a time.
 */
export function AdvisorChat({
  brandId,
  conversationId,
  availability,
  onConversation,
  onConversationGone,
  onAppLink,
  mode,
  onMode,
  work,
  chatFiles,
  workFiles,
  list,
  composer,
}: {
  brandId: string
  conversationId: string | null
  /** Null while the advisor is off: the chat then only works. */
  availability: AdvisorAvailability | null
  onConversation: (id: string) => void
  /** The open chat is no longer there: a new one opens instead. */
  onConversationGone: () => void
  onAppLink: (path: string) => void
  mode: AssistantMode
  onMode: (mode: AssistantMode) => void
  work: ContentWork
  chatFiles: Files
  workFiles: Files
  list: RefObject<HTMLDivElement | null>
  composer: RefObject<HTMLDivElement | null>
}) {
  const { t } = useTranslation('aiAdvisor')
  const { t: tc } = useTranslation('aiContent')
  const errorMessage = useApiErrorMessage('aiAdvisor')
  const toast = useToast()
  const chat = useAdvisorConversation(brandId, conversationId)
  const ask = useAskAdvisor(brandId)
  const stop = useStopAdvisorTurn(brandId, conversationId)
  const finished = useAdvisorTurnFinished(brandId)
  const refreshWorkCredits = useRefreshAiAvailability(brandId)
  const canChat = Boolean(availability?.enabled)
  const canWork = work.enabled
  const working = mode === 'work'
  const files = working ? workFiles : chatFiles
  const form = work.form
  const typed: string = Form.useWatch(['brief', CONTENT_TOPIC_KEY], form) ?? ''

  const advice = chat.data?.turns ?? []
  const contentTurns = canWork ? work.turns : []
  // Both kinds of turn, in the order they were asked.
  const items = [
    ...advice.map((turn) => ({ kind: 'advice' as const, id: turn.id, at: turn.createdAt, turn })),
    ...contentTurns.map((turn) => ({
      kind: 'content' as const,
      id: turn.id,
      at: turn.createdAt,
      turn,
    })),
  ].sort((a, b) => a.at.localeCompare(b.at))
  const last = items.at(-1)
  const answering = advice.find((turn) => turn.status === 'queued' || turn.status === 'running')
  const suggestion =
    !answering && last?.kind === 'advice' && last.turn.status === 'succeeded'
      ? last.turn.followUps[0]
      : undefined
  // One turn at a time in a chat, whichever mode asked it.
  const busy = Boolean(answering) || ask.isPending || work.working || work.sending
  const running = Boolean(answering) || Boolean(work.runningTurn)

  // A remembered chat that has since expired opens as a new one.
  const gone = [chat.error, work.chat.error].some((error) =>
    isApiErrorCode(error, 'RESOURCE_NOT_FOUND'),
  )
  useEffect(() => {
    if (gone && conversationId) onConversationGone()
  }, [gone, conversationId, onConversationGone])

  // Credits and the chat list catch up once a turn of either kind starts or is over.
  const before = useRef({ busy: false, running: false })
  useEffect(() => {
    const was = before.current
    if ((was.busy && !busy) || (!was.running && running)) {
      finished()
      // Both modes spend the same Credits, each showing them from its own reading.
      refreshWorkCredits()
    }
    before.current = { busy, running }
  }, [busy, running, finished, refreshWorkCredits])

  // New words keep the latest turn in sight; scrolled up to read, the chat shows a way back down
  // instead of jumping there.
  const [awayFromEnd, setAwayFromEnd] = useState(false)
  useEffect(() => {
    const element = list.current
    if (element) element.scrollTop = element.scrollHeight
    setAwayFromEnd(false)
  }, [
    items.length,
    answering?.id,
    chat.dataUpdatedAt,
    last?.id,
    last?.turn.status,
    work.showPending,
  ])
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

  const uploading = files.items.some((item) => item.status === 'uploading')

  const sendChat = (question: string) => {
    const message = question.trim()
    if (!message || busy || uploading || !canChat) return
    const attachmentIds = chatFiles.items.flatMap((item) =>
      item.status === 'ready' && item.uploaded ? [item.uploaded.id] : [],
    )
    // The files leave the box at once, and come back if the question cannot go.
    chatFiles.hold(SENDING)
    ask.mutate(
      {
        message,
        ...(conversationId ? { conversationId } : {}),
        ...(attachmentIds.length ? { attachmentIds } : {}),
        screen: window.location.pathname,
      },
      {
        onSuccess: (asked) => {
          if (form.getFieldValue(['brief', CONTENT_TOPIC_KEY]) === question)
            form.setFieldValue(['brief', CONTENT_TOPIC_KEY], '')
          chatFiles.consumeHeld(SENDING)
          if (asked.conversationId !== conversationId) onConversation(asked.conversationId)
        },
        onError: (error) => {
          chatFiles.restoreHeld(SENDING)
          toast.error({ title: errorMessage(error, t('composer.sendError')) })
        },
      },
    )
  }

  const stopRunning = () => {
    if (answering) stop.mutate(answering.id)
    else work.stopRunning()
  }

  // Enter sends and Shift+Enter starts a new line; an Enter that confirms what an input method is
  // composing belongs to it (keyCode 229 is how Safari reports the last one). Escape stops the turn
  // being written, Tab takes the first follow-up into an empty box and ↑ edits the last request.
  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Escape' && running) {
      event.preventDefault()
      event.stopPropagation()
      stopRunning()
      return
    }
    if (event.key === 'Tab' && !typed && suggestion && !working) {
      event.preventDefault()
      form.setFieldValue(['brief', CONTENT_TOPIC_KEY], suggestion)
      return
    }
    if (event.key === 'ArrowUp' && !event.currentTarget.value && working) {
      if (work.editLast()) event.preventDefault()
      return
    }
    if (event.key !== 'Enter' || event.shiftKey) return
    if (event.nativeEvent.isComposing || event.keyCode === 229) return
    event.preventDefault()
    form.submit()
  }

  // Work mode attaches nothing while a sent message is edited or waits for its own files.
  const canAttach = working ? work.canAttach : true

  // A pasted file or screenshot is attached like a picked one; long pasted text becomes a card.
  const onPaste = (event: ClipboardEvent<HTMLTextAreaElement>) => {
    if (!canAttach) return
    const pastedFiles = filesFromClipboard(event.clipboardData)
    if (pastedFiles.length) {
      event.preventDefault()
      files.add(pastedFiles)
      return
    }
    const data = event.clipboardData
    const pasted = data && typeof data.getData === 'function' ? data.getData('text/plain') : ''
    const boxMax = working ? WORK_MESSAGE_MAX_LENGTH : ADVISOR_MESSAGE_MAX_LENGTH
    if (!pastesAsFile(pasted, event.currentTarget.value.length, boxMax)) return
    event.preventDefault()
    files.addPasted(pasted)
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
      if (canAttach) files.add(filesFromClipboard(event.dataTransfer))
    },
  }
  // A file dropped beside the composer would make the browser open it and leave the app.
  const keepDropsInApp = (event: DragEvent<HTMLElement>) => {
    if (carriesFiles(event)) event.preventDefault()
  }

  // A post idea of the advisor goes to work mode, typed in to send or change.
  const writePost = (brief: string) => {
    onMode('work')
    form.setFieldValue(['brief', CONTENT_TOPIC_KEY], brief)
    composer.current?.querySelector('textarea')?.focus()
  }

  const ready = working
    ? work.ready && !busy
    : Boolean(typed.trim()) && !busy && !uploading && !chatFiles.failed && canChat

  const percent = Math.round((chat.data?.fullness ?? 0) * 100)
  const creditsOf = (left: number | null, total: number | null) =>
    left === null || total === null
      ? t('meter.creditsUnlimited')
      : t('meter.credits', { left, total })
  const left = working
    ? (work.availability?.creditsRemaining ?? null)
    : (availability?.creditsRemaining ?? null)
  const total = working
    ? (work.availability?.creditsTotal ?? null)
    : (availability?.creditsTotal ?? null)
  const credits = creditsOf(left, total)
  // At or below a tenth of the month's Credits, the count warns.
  const lowCredits = left !== null && Boolean(total) && left / total! <= LOW_CREDITS_SHARE

  const empty: ReactNode = working ? (
    <div className="grid content-center justify-items-center gap-4 py-4">{work.hero}</div>
  ) : (
    <div className="grid h-full content-center justify-items-center gap-4 text-center">
      <img
        src={robotHead}
        alt=""
        aria-hidden
        className="h-16 w-auto select-none"
        draggable={false}
      />
      <div className="grid gap-1">
        <p className="text-heading-4 text-text-primary">{t('empty.title')}</p>
        <p className="max-w-[320px] text-body-sm text-text-tertiary">{t('empty.description')}</p>
      </div>
      <div className="grid w-full max-w-[340px] gap-2">
        {EXAMPLES.map((key) => (
          <button
            key={key}
            type="button"
            disabled={busy}
            onClick={() => sendChat(t(`empty.examples.${key}`))}
            className="rounded-lg border border-border-subtle bg-bg-surface px-3 py-2 text-start text-body-sm text-text-secondary transition-colors hover:border-ai-300 hover:text-ai-700 focus-visible:focus-ring disabled:opacity-50"
          >
            {t(`empty.examples.${key}`)}
          </button>
        ))}
      </div>
    </div>
  )

  const loading =
    conversationId !== null &&
    (chat.isPending || (canWork && work.chat.isPending)) &&
    !work.showPending
  const failed = conversationId !== null && (chat.isError || (canWork && work.chat.isError))

  const body: ReactNode =
    working && work.blocker ? (
      work.blocker
    ) : loading ? (
      <div className="flex h-full items-center justify-center">
        <Spin tone="ai" />
      </div>
    ) : failed ? (
      <SectionError
        title={errorMessage(chat.error ?? work.chat.error, t('errors.loadChat'))}
        retryLabel={t('turn.retry')}
        onRetry={() => {
          void chat.refetch()
          if (canWork) void work.chat.refetch()
        }}
      />
    ) : items.length || work.showPending ? (
      <ul className="grid gap-6" aria-label={tc('chat.list')}>
        {items.map((item) =>
          item.kind === 'advice' ? (
            <li key={item.id}>
              <AdvisorTurnView
                brandId={brandId}
                conversationId={conversationId!}
                turn={item.turn}
                last={item.id === last?.id}
                onAsk={sendChat}
                onAppLink={onAppLink}
                onWritePost={canWork ? writePost : undefined}
              />
            </li>
          ) : (
            work.renderTurn(item.turn)
          ),
        )}
        {work.pendingNode}
      </ul>
    ) : (
      empty
    )

  return (
    <Form
      form={form}
      layout="vertical"
      requiredMark={false}
      initialValues={work.initialValues}
      onValuesChange={work.resetErrors}
      // Every value, including switches in a menu that was never opened.
      onFinish={() => (working ? void work.submit() : sendChat(typed))}
      className="flex min-h-0 flex-1 flex-col"
    >
      <div
        className="flex min-h-0 flex-1 flex-col"
        onDragOver={keepDropsInApp}
        onDrop={keepDropsInApp}
      >
        <div className="relative flex min-h-0 flex-1 flex-col">
          <div
            ref={list}
            onScroll={onListScroll}
            className="app-scrollbar min-h-0 flex-1 overflow-y-auto px-4 py-4"
          >
            {body}
          </div>
          {awayFromEnd ? (
            <button
              type="button"
              aria-label={tc('chat.toEnd')}
              title={tc('chat.toEnd')}
              onClick={toEnd}
              className="absolute bottom-3 left-1/2 flex size-10 -translate-x-1/2 items-center justify-center rounded-pill border border-border-subtle bg-bg-surface/80 text-[20px] text-text-secondary backdrop-blur-md transition-colors hover:border-ai-300 hover:text-ai-700 focus-visible:focus-ring"
            >
              <IconArrowDownLight aria-hidden />
            </button>
          ) : null}
        </div>

        <div ref={composer} className="grid gap-2 border-t border-border-subtle px-3 pt-3 pb-2">
          {working ? work.composerError : null}
          {!working && availability && !availability.canRead ? (
            <p className="rounded-md bg-warning-50 px-3 py-2 text-caption text-warning-700">
              {t('meter.noCredits')}
            </p>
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
                {working ? tc('attach.dropHere') : t('composer.dropHere')}
              </div>
            ) : null}
            {working ? work.composerTop : null}
            {working && work.editing ? null : (
              <AttachmentList
                items={files.items}
                onRemove={files.remove}
                onRetry={files.retry}
                onEditPasted={files.editPasted}
              />
            )}
            <Form.Item
              name={['brief', CONTENT_TOPIC_KEY]}
              className="!mb-0 [&_textarea]:!resize-none [&_textarea]:!border-0 [&_textarea]:!p-0 [&_textarea]:!shadow-none"
            >
              <Textarea
                className="app-scrollbar"
                autoSize={{ minRows: 2, maxRows: 6 }}
                maxLength={working ? WORK_MESSAGE_MAX_LENGTH : ADVISOR_MESSAGE_MAX_LENGTH}
                onKeyDown={onKeyDown}
                onPaste={onPaste}
                aria-label={
                  working
                    ? tc(work.editing ? 'chat.editLabel' : 'form.topic')
                    : t('composer.placeholder')
                }
                placeholder={
                  working
                    ? work.editing
                      ? tc('chat.editPlaceholder')
                      : work.topicRequired
                        ? tc('form.topicPlaceholder')
                        : tc('form.detailPlaceholder')
                    : suggestion
                      ? t('composer.suggestion', { text: suggestion })
                      : t('composer.placeholder')
                }
              />
            </Form.Item>
            <div className="mt-2 flex items-center gap-2">
              <AttachButton
                {...(working ? {} : { rules: ADVISOR_RULES })}
                disabled={files.full || !canAttach}
                onPick={files.add}
              />
              {canChat && canWork ? (
                <ModeSwitch mode={mode} onMode={onMode} disabled={work.editing} />
              ) : null}
              <span className="flex-1" />
              {running ? (
                // While a turn is written, sending gives way to stopping it.
                <button
                  type="button"
                  aria-label={t('composer.stop')}
                  title={t('composer.stop')}
                  disabled={stop.isPending || work.stopping}
                  onClick={stopRunning}
                  className="flex size-[36px] shrink-0 items-center justify-center rounded-lg bg-error-600 text-icon-sm text-text-inverse transition-colors hover:bg-error-700 focus-visible:focus-ring disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-error-600"
                >
                  {stop.isPending || work.stopping ? (
                    <Spin size="sm" indicator="ring" className="text-text-inverse" />
                  ) : (
                    <IconStopSolid aria-hidden />
                  )}
                </button>
              ) : (
                <button
                  type="submit"
                  aria-label={working ? tc('form.submit') : t('composer.send')}
                  title={working ? tc('form.submit') : t('composer.send')}
                  disabled={!ready}
                  className="flex size-[36px] shrink-0 items-center justify-center rounded-lg bg-action-primary text-icon-md text-text-inverse transition-colors hover:bg-action-primary-hover focus-visible:focus-ring disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-action-primary"
                >
                  {ask.isPending || work.sending ? (
                    <Spin size="sm" indicator="ring" className="text-text-inverse" />
                  ) : (
                    <IconSendSolid aria-hidden />
                  )}
                </button>
              )}
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-1 text-caption text-text-tertiary">
            <span
              className={lowCredits ? 'text-warning-700' : undefined}
              title={
                working || !availability
                  ? undefined
                  : t('composer.hint', {
                      read: availability.readCredits,
                      search: availability.searchCredits,
                    })
              }
            >
              {credits}
            </span>
            {conversationId ? (
              <span title={t('meter.fullHint')} className="inline-flex items-center gap-2">
                <span className="h-1 w-12 overflow-hidden rounded-full bg-bg-surface-muted">
                  <span
                    className={`block h-full ${percent >= 80 ? 'bg-warning-500' : 'bg-ai-500'}`}
                    style={{ width: `${percent}%` }}
                  />
                </span>
                {t('meter.full', { percent })}
              </span>
            ) : null}
          </div>
        </div>
      </div>
      {work.dialogs}
    </Form>
  )
}

/** Chat or work, for the next message; the choice stays until changed. */
function ModeSwitch({
  mode,
  onMode,
  disabled,
}: {
  mode: AssistantMode
  onMode: (mode: AssistantMode) => void
  disabled: boolean
}) {
  const { t } = useTranslation('aiAdvisor')
  return (
    <div
      role="radiogroup"
      aria-label={t('mode.label')}
      className="inline-flex shrink-0 rounded-lg bg-bg-surface-muted p-[2px]"
    >
      {(['chat', 'work'] as const).map((key) => (
        <button
          key={key}
          type="button"
          role="radio"
          aria-checked={mode === key}
          title={t(`mode.${key}Hint`)}
          disabled={disabled && mode !== key}
          onClick={() => onMode(key)}
          className={
            'rounded-md px-2 py-1 text-label-sm transition-colors focus-visible:focus-ring disabled:cursor-not-allowed disabled:opacity-50 ' +
            (mode === key
              ? 'bg-bg-surface text-ai-700 shadow-xs'
              : 'text-text-tertiary hover:text-text-secondary')
          }
        >
          {t(`mode.${key}`)}
        </button>
      ))}
    </div>
  )
}
