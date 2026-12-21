import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import launcherRobot from '@/assets/ai/assistant-launcher.svg'
import { ClickWave, Dropdown, Tooltip } from '@/shared/ui'
import { useAiAdvisor } from './AdvisorProvider'

const HOVER_GRACE_MS = 400

/**
 * The AI robot in the bottom corner of every screen. With both AIs open to this person it asks
 * which: the advisor or writing content; with one, it opens that one at once. Hidden while either
 * is open.
 */
export function AssistantLauncher({
  hidden = false,
  raised = false,
  content,
}: {
  hidden?: boolean
  /** Sits above a bar pinned to the bottom of the screen, as on the post screen below 1280px. */
  raised?: boolean
  /** The content AI, where this person may use it. */
  content?: { available: boolean; isOpen: boolean; open: () => void }
}) {
  const { t } = useTranslation('aiAdvisor')
  const advisor = useAiAdvisor()
  const [menuOpen, setMenuOpen] = useState(false)
  // Pointing opens the menu just before the click lands; that click must not close it again.
  const openedAt = useRef(0)
  const showMenu = (next: boolean) => {
    if (next) openedAt.current = Date.now()
    else if (Date.now() - openedAt.current < HOVER_GRACE_MS) return
    setMenuOpen(next)
  }
  const canAdvise = Boolean(advisor?.available)
  const canWrite = Boolean(content?.available)
  const anyOpen = Boolean(advisor?.isOpen || content?.isOpen)
  if (hidden || anyOpen || (!canAdvise && !canWrite)) return null

  const button = (onClick?: () => void) => (
    <button
      type="button"
      aria-label={t('launcher.label')}
      aria-haspopup={canAdvise && canWrite ? 'menu' : undefined}
      onClick={onClick}
      className="flex size-[120px] items-center justify-center rounded-pill transition-[filter,transform] duration-fast hover:-translate-y-[2px] hover:brightness-105 focus-visible:focus-ring active:translate-y-0 active:brightness-95"
    >
      {/* Its eyes blink and its sparks flicker, drawn in the file itself. */}
      <img src={launcherRobot} alt="" draggable={false} className="size-full" />
    </button>
  )
  const choose = (which: 'advisor' | 'content') => {
    setMenuOpen(false)
    if (which === 'advisor') advisor?.open()
    else content?.open()
  }
  const optionClass =
    'w-full rounded-md px-3 py-2 text-start hover:bg-bg-surface-muted focus-visible:focus-ring'

  return (
    <div
      className={`pointer-events-none fixed end-5 bottom-5 z-header md:end-8 md:bottom-8 ${raised ? 'max-xl:bottom-[88px] md:max-xl:bottom-[96px]' : ''}`}
    >
      <span className="pointer-events-auto inline-flex">
        {canAdvise && canWrite ? (
          // Pointing at the robot shows the two choices, as a click does.
          <span className="inline-flex" onMouseEnter={() => !menuOpen && showMenu(true)}>
            <Dropdown
              open={menuOpen}
              onOpenChange={showMenu}
              placement="topRight"
              caret={false}
              highlightTrigger={false}
              content={
                <div role="menu" className="grid w-[168px] gap-[2px] p-1">
                  <button
                    type="button"
                    role="menuitem"
                    className={optionClass}
                    onClick={() => choose('advisor')}
                  >
                    <span className="text-label-md text-text-primary">{t('launcher.advisor')}</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    className={optionClass}
                    onClick={() => choose('content')}
                  >
                    <span className="text-label-md text-text-primary">{t('launcher.content')}</span>
                  </button>
                </div>
              }
            >
              {button()}
            </Dropdown>
          </span>
        ) : (
          <Tooltip
            title={canAdvise ? t('launcher.advisor') : t('launcher.content')}
            placement="left"
          >
            <span className="inline-flex">
              <ClickWave>{button(() => (canAdvise ? advisor?.open() : content?.open()))}</ClickWave>
            </span>
          </Tooltip>
        )}
      </span>
    </div>
  )
}
