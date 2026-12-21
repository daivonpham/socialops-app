import {
  useEffect,
  useRef,
  useState,
  type ClipboardEvent,
  type DragEvent,
  type KeyboardEvent,
} from 'react'
import { useTranslation } from 'react-i18next'
import {
  AttachButton,
  AttachmentList,
  filesFromClipboard,
  pastesAsFile,
  useAttachments,
  type AttachmentRules,
} from '@/features/ai-content'
import { useApiErrorMessage } from '@/shared/hooks'
import {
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

/**
 * What is typed and attached but not sent. It lives with the panel, so opening the chat list,
 * popping out, docking or minimising keeps it; another chat starts with an empty one.
 */
export function useAdvisorDraft(brandId: string, conversationId: string | null) {
  const [text, setText] = useState('')
  const attachments = useAttachments(brandId, ADVISOR_RULES)
  const clearFiles = useRef(attachments.clear)
  clearFiles.current = attachments.clear
  const shown = useRef(conversationId)
  useEffect(() => {
    if (shown.current === conversationId) return
    shown.current = conversationId
    setText('')
    clearFiles.current()
  }, [conversationId])
  return { text, setText, attachments }
}

export type AdvisorDraft = ReturnType<typeof useAdvisorDraft>

const EXAMPLES = ['howTo', 'figures', 'advice'] as const

/** The advisor's messages and composer for one chat, or a new one while `conversationId` is null. */
export function AdvisorChat({
  brandId,
  conversationId,
  availability,
  onConversation,
  onAppLink,
  onWritePost,
  draft,
}: {
  brandId: string
  conversationId: string | null
  availability: AdvisorAvailability
  onConversation: (id: string) => void
  onAppLink: (path: string) => void
  onWritePost?: (brief: string) => void
  draft: AdvisorDraft
}) {
  const { t } = useTranslation('aiAdvisor')
  const errorMessage = useApiErrorMessage('aiAdvisor')
  const toast = useToast()
  const chat = useAdvisorConversation(brandId, conversationId)
  const ask = useAskAdvisor(brandId)
  const stop = useStopAdvisorTurn(brandId, conversationId)
  const finished = useAdvisorTurnFinished(brandId)
  const { text, setText, attachments } = draft
  const scroller = useRef<HTMLDivElement>(null)

  const turns = chat.data?.turns ?? []
  const running = turns.find((turn) => turn.status === 'queued' || turn.status === 'running')
  const last = turns.at(-1)
  const suggestion = !running && last?.status === 'succeeded' ? last.followUps[0] : undefined
  const busy = Boolean(running) || ask.isPending

  // Credits and the chat list catch up once an answer is over.
  const wasRunning = useRef(false)
  useEffect(() => {
    if (wasRunning.current && !running) finished()
    wasRunning.current = Boolean(running)
  }, [running, finished])

  // New words keep the latest answer in sight.
  useEffect(() => {
    const element = scroller.current
    if (element) element.scrollTop = element.scrollHeight
  }, [turns.length, running?.id, chat.dataUpdatedAt])

  const uploading = attachments.items.some((item) => item.status === 'uploading')

  const send = (question: string) => {
    const message = question.trim()
    if (!message || busy || uploading) return
    const attachmentIds = attachments.items.flatMap((item) =>
      item.status === 'ready' && item.uploaded ? [item.uploaded.id] : [],
    )
    // The files leave the box at once, and come back if the question cannot go.
    attachments.hold(SENDING)
    ask.mutate(
      {
        message,
        ...(conversationId ? { conversationId } : {}),
        ...(attachmentIds.length ? { attachmentIds } : {}),
        screen: window.location.pathname,
      },
      {
        onSuccess: (asked) => {
          setText('')
          attachments.consumeHeld(SENDING)
          if (asked.conversationId !== conversationId) onConversation(asked.conversationId)
        },
        onError: (error) => {
          attachments.restoreHeld(SENDING)
          toast.error({ title: errorMessage(error, t('composer.sendError')) })
        },
      },
    )
  }

  // Enter sends and Shift+Enter starts a new line; an Enter that confirms what an input method is
  // composing belongs to it (keyCode 229 is how Safari reports the last one). Escape stops the
  // answer being written, and Tab takes the first follow-up into an empty box.
  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Escape' && running) {
      event.preventDefault()
      event.stopPropagation()
      stop.mutate(running.id)
      return
    }
    if (event.key === 'Tab' && !text && suggestion) {
      event.preventDefault()
      setText(suggestion)
      return
    }
    if (event.key !== 'Enter' || event.shiftKey) return
    if (event.nativeEvent.isComposing || event.keyCode === 229) return
    event.preventDefault()
    send(text)
  }

  // A pasted file or screenshot is attached like a picked one; long pasted text becomes a card.
  const onPaste = (event: ClipboardEvent<HTMLTextAreaElement>) => {
    const files = filesFromClipboard(event.clipboardData)
    if (files.length) {
      event.preventDefault()
      attachments.add(files)
      return
    }
    const data = event.clipboardData
    const pasted = data && typeof data.getData === 'function' ? data.getData('text/plain') : ''
    if (!pastesAsFile(pasted, event.currentTarget.value.length, ADVISOR_MESSAGE_MAX_LENGTH)) return
    event.preventDefault()
    attachments.addPasted(pasted)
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
      event.dataTransfer.dropEffect = 'copy'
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
      attachments.add(filesFromClipboard(event.dataTransfer))
    },
  }
  // A file dropped beside the composer would make the browser open it and leave the app.
  const keepDropsInApp = (event: DragEvent<HTMLElement>) => {
    if (carriesFiles(event)) event.preventDefault()
  }

  const percent = Math.round((chat.data?.fullness ?? 0) * 100)
  const credits =
    availability.creditsTotal === null || availability.creditsRemaining === null
      ? t('meter.creditsUnlimited')
      : t('meter.credits', {
          left: availability.creditsRemaining,
          total: availability.creditsTotal,
        })

  return (
    <div
      className="flex min-h-0 flex-1 flex-col"
      onDragOver={keepDropsInApp}
      onDrop={keepDropsInApp}
    >
      <div ref={scroller} className="app-scrollbar min-h-0 flex-1 overflow-y-auto px-4 py-4">
        {conversationId && chat.isPending ? (
          <div className="flex h-full items-center justify-center">
            <Spin tone="ai" />
          </div>
        ) : conversationId && chat.isError ? (
          <SectionError
            title={errorMessage(chat.error, t('errors.loadChat'))}
            retryLabel={t('turn.retry')}
            onRetry={() => void chat.refetch()}
          />
        ) : turns.length ? (
          <div className="grid gap-6">
            {turns.map((turn) => (
              <AdvisorTurnView
                key={turn.id}
                brandId={brandId}
                conversationId={conversationId!}
                turn={turn}
                last={turn.id === last?.id}
                onAsk={send}
                onAppLink={onAppLink}
                onWritePost={onWritePost}
              />
            ))}
          </div>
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
              <p className="max-w-[320px] text-body-sm text-text-tertiary">
                {t('empty.description')}
              </p>
            </div>
            <div className="grid w-full max-w-[340px] gap-2">
              {EXAMPLES.map((key) => (
                <button
                  key={key}
                  type="button"
                  disabled={busy}
                  onClick={() => send(t(`empty.examples.${key}`))}
                  className="rounded-lg border border-border-subtle bg-bg-surface px-3 py-2 text-start text-body-sm text-text-secondary transition-colors hover:border-ai-300 hover:text-ai-700 focus-visible:focus-ring disabled:opacity-50"
                >
                  {t(`empty.examples.${key}`)}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="grid gap-2 border-t border-border-subtle px-3 pt-3 pb-2">
        {!availability.canRead ? (
          <p className="rounded-md bg-warning-50 px-3 py-2 text-caption text-warning-700">
            {t('meter.noCredits')}
          </p>
        ) : null}
        <div
          {...dropTarget}
          className="relative rounded-xl border border-border-subtle bg-bg-surface px-4 pt-3 pb-2 shadow-xs transition-colors focus-within:border-ai-400"
        >
          {dragging ? (
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0 z-[1] flex items-center justify-center gap-2 rounded-xl border-2 border-dashed border-ai-400 bg-ai-50/95 text-label-md text-ai-700"
            >
              <IconAttach className="text-icon-md" />
              {t('composer.dropHere')}
            </div>
          ) : null}
          <AttachmentList
            items={attachments.items}
            onRemove={attachments.remove}
            onRetry={attachments.retry}
            onEditPasted={attachments.editPasted}
          />
          <Textarea
            value={text}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={onKeyDown}
            onPaste={onPaste}
            placeholder={
              suggestion
                ? t('composer.suggestion', { text: suggestion })
                : t('composer.placeholder')
            }
            aria-label={t('composer.placeholder')}
            maxLength={ADVISOR_MESSAGE_MAX_LENGTH}
            autoSize={{ minRows: 2, maxRows: 6 }}
            className="app-scrollbar !resize-none !border-0 !p-0 !shadow-none"
          />
          <div className="mt-2 flex items-center justify-between">
            <AttachButton
              rules={ADVISOR_RULES}
              disabled={attachments.full}
              onPick={attachments.add}
            />
            {running ? (
              // While an answer is written, sending gives way to stopping it.
              <button
                type="button"
                aria-label={t('composer.stop')}
                title={t('composer.stop')}
                disabled={stop.isPending}
                onClick={() => stop.mutate(running.id)}
                className="flex size-[36px] shrink-0 items-center justify-center rounded-lg bg-error-600 text-icon-sm text-text-inverse transition-colors hover:bg-error-700 focus-visible:focus-ring disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-error-600"
              >
                {stop.isPending ? (
                  <Spin size="sm" indicator="ring" className="text-text-inverse" />
                ) : (
                  <IconStopSolid aria-hidden />
                )}
              </button>
            ) : (
              <button
                type="button"
                aria-label={t('composer.send')}
                title={t('composer.send')}
                disabled={!text.trim() || busy || uploading || attachments.failed}
                onClick={() => send(text)}
                className="flex size-[36px] shrink-0 items-center justify-center rounded-lg bg-action-primary text-icon-md text-text-inverse transition-colors hover:bg-action-primary-hover focus-visible:focus-ring disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-action-primary"
              >
                {ask.isPending ? (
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
            title={t('composer.hint', {
              read: availability.readCredits,
              search: availability.searchCredits,
            })}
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
  )
}
