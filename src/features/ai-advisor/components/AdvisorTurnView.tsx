import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { CodedError } from '@/shared/api/errors'
import { isPastedFile, PastedHistoryCard } from '@/features/ai-content'
import { useApiErrorMessage } from '@/shared/hooks'
import { openFile } from '@/shared/lib/openFile'
import {
  IconCheck,
  IconCopy,
  IconFileText,
  IconGlobe,
  IconSparkles,
  IconThumbsDown,
  IconThumbsUp,
  Image,
  ImagePreviewGroup,
  MarkdownText,
  Spin,
  useToast,
} from '@/shared/ui'
import { useAdvisorFeedback, useAdvisorLiveText, type AdvisorTurn } from '../api'

const STOPPED = 'AI_GENERATION_STOPPED'

function IconAction({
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
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={pressed}
      onClick={onClick}
      className={
        'inline-flex size-8 items-center justify-center rounded-md text-icon-md transition-colors focus-visible:focus-ring ' +
        (pressed
          ? 'text-ai-600'
          : 'text-text-tertiary hover:bg-bg-surface-subtle hover:text-text-secondary')
      }
    >
      {children}
    </button>
  )
}

/** One question and its answer, with what can be done with the answer. */
export function AdvisorTurnView({
  brandId,
  conversationId,
  turn,
  last,
  onAsk,
  onAppLink,
  onWritePost,
}: {
  brandId: string
  conversationId: string
  turn: AdvisorTurn
  /** Only the last answer offers its follow-ups. */
  last: boolean
  onAsk: (question: string) => void
  onAppLink: (path: string) => void
  onWritePost?: (brief: string) => void
}) {
  const { t } = useTranslation('aiAdvisor')
  const errorMessage = useApiErrorMessage('aiAdvisor')
  const toast = useToast()
  const running = turn.status === 'queued' || turn.status === 'running'
  const live = useAdvisorLiveText(brandId, turn.id, running)
  const feedback = useAdvisorFeedback(brandId, conversationId)
  const [copied, setCopied] = useState(false)

  const rate = (rating: 'up' | 'down') =>
    feedback.mutate(
      { turnId: turn.id, rating: turn.feedback === rating ? null : rating },
      { onError: (error) => toast.error({ title: errorMessage(error, t('turn.feedbackError')) }) },
    )

  const copy = () => {
    if (!turn.answer) return
    void navigator.clipboard.writeText(turn.answer).then(() => {
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1500)
    })
  }

  return (
    <article className="grid gap-3">
      <div className="ms-auto grid max-w-[85%] justify-items-end gap-2">
        {turn.files.length ? (
          <ImagePreviewGroup>
            <ul className="flex flex-wrap justify-end gap-2" aria-label={t('turn.files')}>
              {turn.files.map((file) => (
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
                  ) : (
                    <button
                      type="button"
                      title={file.name}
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
        <p className="rounded-xl rounded-ee-sm bg-ai-100 px-4 py-3 text-body-sm whitespace-pre-wrap text-text-primary">
          {turn.question}
        </p>
      </div>

      {running ? (
        live ? (
          <MarkdownText streaming className="text-body-sm text-text-primary">
            {live}
          </MarkdownText>
        ) : (
          <p className="flex items-center gap-2 text-body-sm text-text-tertiary">
            <Spin size="sm" tone="ai" />
            {t('turn.thinking')}
          </p>
        )
      ) : turn.status === 'failed' ? (
        <div className="flex flex-wrap items-center gap-3 text-body-sm text-text-tertiary">
          <span>
            {turn.errorCode === STOPPED
              ? t('turn.stopped')
              : errorMessage(new CodedError(turn.errorCode ?? ''), t('turn.failed'))}
          </span>
          {last ? (
            <button
              type="button"
              onClick={() => onAsk(turn.question)}
              className="text-label-sm text-link hover:text-link-hover focus-visible:focus-ring"
            >
              {t('turn.retry')}
            </button>
          ) : null}
        </div>
      ) : (
        <div className="grid gap-3">
          <MarkdownText className="text-body-sm text-text-primary" onAppLink={onAppLink}>
            {turn.answer ?? ''}
          </MarkdownText>

          {turn.sources.length ? (
            <div className="grid gap-1">
              <span className="text-label-sm text-text-tertiary">{t('turn.sources')}</span>
              <ul className="flex flex-wrap gap-2">
                {turn.sources.map((source) => (
                  <li key={source.url}>
                    <a
                      href={source.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={source.url}
                      className="inline-flex max-w-[220px] items-center gap-1 rounded-pill border border-border-subtle px-2 py-[2px] text-caption text-text-secondary hover:border-ai-300 focus-visible:focus-ring"
                    >
                      <IconGlobe aria-hidden className="shrink-0" />
                      <span className="truncate">{source.title}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {turn.postIdeas.length ? (
            <div className="grid gap-2">
              <span className="text-label-sm text-text-tertiary">{t('turn.ideas')}</span>
              {turn.postIdeas.map((idea) => (
                <div
                  key={idea.title}
                  className="grid gap-2 rounded-lg border border-border-subtle bg-bg-surface px-3 py-2"
                >
                  <span className="text-label-md text-text-primary">{idea.title}</span>
                  <span className="text-body-sm text-text-secondary">{idea.brief}</span>
                  {onWritePost ? (
                    <button
                      type="button"
                      onClick={() => onWritePost(`${idea.title}\n\n${idea.brief}`)}
                      className="inline-flex w-fit items-center gap-1 text-label-sm text-ai-700 hover:text-ai-600 focus-visible:focus-ring"
                    >
                      <IconSparkles aria-hidden />
                      {t('turn.writePost')}
                    </button>
                  ) : null}
                </div>
              ))}
            </div>
          ) : null}

          <div className="-ms-2 flex items-center gap-2">
            <IconAction label={t('turn.copy')} onClick={copy}>
              {copied ? <IconCheck /> : <IconCopy />}
            </IconAction>
            <IconAction
              label={t('turn.like')}
              pressed={turn.feedback === 'up'}
              onClick={() => rate('up')}
            >
              <IconThumbsUp />
            </IconAction>
            <IconAction
              label={t('turn.dislike')}
              pressed={turn.feedback === 'down'}
              onClick={() => rate('down')}
            >
              <IconThumbsDown />
            </IconAction>
          </div>

          {last && turn.followUps.length ? (
            <div className="grid gap-2">
              <span className="text-label-sm text-text-tertiary">{t('turn.followUps')}</span>
              {turn.followUps.map((question) => (
                <button
                  key={question}
                  type="button"
                  onClick={() => onAsk(question)}
                  className="rounded-lg border border-border-subtle bg-bg-surface px-3 py-2 text-start text-body-sm text-text-secondary transition-colors hover:border-ai-300 hover:text-ai-700 focus-visible:focus-ring"
                >
                  {question}
                </button>
              ))}
            </div>
          ) : null}
        </div>
      )}
    </article>
  )
}
