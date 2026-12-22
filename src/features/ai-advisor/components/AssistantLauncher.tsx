import { useTranslation } from 'react-i18next'
import launcherRobot from '@/assets/ai/assistant-launcher.svg'
import { ClickWave, IconClose } from '@/shared/ui'
import type { AssistantNews } from '../model/useAnswerNews'
import { useAiAdvisor } from './AdvisorProvider'

/**
 * The AI robot in the bottom corner of every screen: opens the assistant at once, in the mode it
 * was last used in. It says so while an answer is on its way and once one is ready, and then opens
 * on that chat. Hidden while the assistant is open, and where this person can use neither mode.
 */
export function AssistantLauncher({
  hidden = false,
  raised = false,
}: {
  hidden?: boolean
  /** Sits above a bar pinned to the bottom of the screen, as on the post screen below 1280px. */
  raised?: boolean
}) {
  const { t } = useTranslation('aiAdvisor')
  const assistant = useAiAdvisor()
  if (hidden || !assistant?.available || assistant.isOpen) return null
  const { news } = assistant
  const ready = news && news.kind !== 'waiting' ? news : null
  const open = () => assistant.open(ready ? { chatId: ready.chatId } : {})
  return (
    <div
      className={`pointer-events-none fixed end-5 bottom-5 z-header md:end-8 md:bottom-8 ${raised ? 'max-xl:bottom-[88px] md:max-xl:bottom-[96px]' : ''}`}
    >
      <div role="status" className="absolute end-[108px] bottom-[76px]">
        {news ? (
          <RobotSays
            key={news.kind === 'waiting' ? 'waiting' : news.chatId}
            news={news}
            onOpen={open}
            onDismiss={assistant.dismissNews}
          />
        ) : null}
      </div>
      <span className="pointer-events-auto inline-flex">
        <ClickWave>
          <button
            type="button"
            aria-label={t('launcher.label')}
            onClick={open}
            className="flex size-[120px] items-center justify-center rounded-pill transition-[filter,transform] duration-fast hover:-translate-y-[2px] hover:brightness-105 focus-visible:focus-ring active:translate-y-0 active:brightness-95"
          >
            {/* Its eyes blink and its sparks flicker, drawn in the file itself. */}
            <img
              src={launcherRobot}
              alt=""
              draggable={false}
              className={`size-full ${ready ? 'ai-robot-hop' : ''}`}
            />
          </button>
        </ClickWave>
      </span>
    </div>
  )
}

/** The robot's speech bubble. */
function RobotSays({
  news,
  onOpen,
  onDismiss,
}: {
  news: AssistantNews
  onOpen: () => void
  onDismiss: () => void
}) {
  const { t } = useTranslation('aiAdvisor')
  const bubble =
    'ai-robot-says pointer-events-auto flex w-max max-w-[220px] rounded-xl rounded-ee-sm border border-ai-200 bg-bg-surface shadow-md'
  if (news.kind === 'waiting')
    return (
      <div className={`${bubble} items-center gap-2 px-3 py-2 text-body-sm text-text-secondary`}>
        {t('launcher.waiting')}
        <span aria-hidden className="inline-flex shrink-0 items-center gap-1">
          <span className="ai-typing-dot" />
          <span className="ai-typing-dot" />
          <span className="ai-typing-dot" />
        </span>
      </div>
    )
  return (
    <div className={`${bubble} items-start`}>
      <button
        type="button"
        onClick={onOpen}
        className="grid min-w-0 flex-1 gap-1 rounded-xl py-2 ps-3 text-start focus-visible:focus-ring"
      >
        <span className="text-label-md text-text-primary">{t(`launcher.${news.kind}`)}</span>
        <span className="truncate text-caption text-text-tertiary">{news.title}</span>
      </button>
      <button
        type="button"
        aria-label={t('launcher.dismiss')}
        title={t('launcher.dismiss')}
        onClick={onDismiss}
        className="m-1 inline-flex size-6 shrink-0 items-center justify-center rounded-md text-icon-sm text-text-tertiary hover:bg-bg-surface-subtle hover:text-text-secondary focus-visible:focus-ring"
      >
        <IconClose aria-hidden />
      </button>
    </div>
  )
}
