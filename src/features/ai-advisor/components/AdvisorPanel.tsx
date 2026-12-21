import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import {
  IconAdvisor,
  IconClose,
  IconNewChat,
  IconDockRight,
  IconFloatWindow,
  IconMinimize,
  IconPopOut,
  useToast,
} from '@/shared/ui'
import { useAdvisorConversation, type AdvisorAvailability } from '../api'
import {
  DOCK_DEFAULT_WIDTH,
  clampDock as clampToWindow,
  fitRect,
  startRect,
  type PanelLayout,
  type PanelRect,
} from '../model/panelMemory'
import { usePopout } from '../model/usePopout'
import { AdvisorChat, useAdvisorDraft } from './AdvisorChat'
import { AdvisorChatActions, AdvisorChatListView, AdvisorChatTitle } from './AdvisorMenus'

const MOBILE_QUERY = '(max-width: 767px)'

function useIsMobile(): boolean {
  const [mobile, setMobile] = useState(() => window.matchMedia(MOBILE_QUERY).matches)
  useEffect(() => {
    const query = window.matchMedia(MOBILE_QUERY)
    const onChange = () => setMobile(query.matches)
    query.addEventListener('change', onChange)
    return () => query.removeEventListener('change', onChange)
  }, [])
  return mobile
}

const viewport = () => ({ width: window.innerWidth, height: window.innerHeight })
const clampDock = (width: number) => clampToWindow(width, window.innerWidth)

function HeaderButton({
  label,
  onClick,
  children,
}: {
  label: string
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="inline-flex size-8 shrink-0 items-center justify-center rounded-md text-icon-md text-text-tertiary hover:bg-bg-surface-subtle hover:text-text-secondary focus-visible:focus-ring"
    >
      {children}
    </button>
  )
}

/** Drags a pointer from where it went down, telling the change since then. */
function startDrag(
  event: ReactPointerEvent,
  onMove: (dx: number, dy: number) => void,
  onEnd: () => void,
) {
  event.preventDefault()
  const startX = event.clientX
  const startY = event.clientY
  const target = event.currentTarget as HTMLElement
  target.setPointerCapture(event.pointerId)
  const move = (moveEvent: PointerEvent) =>
    onMove(moveEvent.clientX - startX, moveEvent.clientY - startY)
  const up = () => {
    target.removeEventListener('pointermove', move)
    target.removeEventListener('pointerup', up)
    target.removeEventListener('pointercancel', up)
    onEnd()
  }
  target.addEventListener('pointermove', move)
  target.addEventListener('pointerup', up)
  target.addEventListener('pointercancel', up)
}

type Edge = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw'
const EDGES: Array<{ edge: Edge; className: string }> = [
  { edge: 'n', className: 'top-0 inset-x-3 h-[6px] cursor-ns-resize' },
  { edge: 's', className: 'bottom-0 inset-x-3 h-[6px] cursor-ns-resize' },
  { edge: 'e', className: 'right-0 inset-y-3 w-[6px] cursor-ew-resize' },
  { edge: 'w', className: 'left-0 inset-y-3 w-[6px] cursor-ew-resize' },
  { edge: 'nw', className: 'top-0 left-0 size-3 cursor-nwse-resize' },
  { edge: 'se', className: 'bottom-0 right-0 size-3 cursor-nwse-resize' },
  { edge: 'ne', className: 'top-0 right-0 size-3 cursor-nesw-resize' },
  { edge: 'sw', className: 'bottom-0 left-0 size-3 cursor-nesw-resize' },
]

function resized(rect: PanelRect, edge: Edge, dx: number, dy: number): PanelRect {
  let { x, y, width, height } = rect
  if (edge.includes('e')) width += dx
  if (edge.includes('s')) height += dy
  if (edge.includes('w')) {
    width -= dx
    x += dx
  }
  if (edge.includes('n')) {
    height -= dy
    y += dy
  }
  return { x, y, width, height }
}

/**
 * The advisor's window: floating anywhere on the page or docked on the right, both resizable,
 * minimised to a bar, full screen on a phone, or popped out into a window of its own.
 */
export function AdvisorPanel({
  brandId,
  availability,
  layout,
  onLayout,
  conversationId,
  onConversation,
  onClose,
  minimized,
  onMinimize,
  onAppLink,
  onWritePost,
  onPoppedOut,
  onDockLive,
}: {
  brandId: string
  availability: AdvisorAvailability
  layout: PanelLayout
  onLayout: (layout: PanelLayout) => void
  conversationId: string | null
  onConversation: (id: string | null) => void
  onClose: () => void
  /** Shrunk to a bar; the provider holds it, so a docked panel gives the page its room back. */
  minimized: boolean
  onMinimize: (minimized: boolean) => void
  onAppLink: (path: string) => void
  onWritePost?: (brief: string) => void
  /** Out in its own window: a docked panel then gives the page its room back. */
  onPoppedOut: (poppedOut: boolean) => void
  /** The docked width while it is being dragged, so the page makes way as it moves. */
  onDockLive: (width: number | null) => void
}) {
  const { t } = useTranslation('aiAdvisor')
  const toast = useToast()
  const mobile = useIsMobile()
  const chat = useAdvisorConversation(brandId, conversationId)
  const draft = useAdvisorDraft(brandId, conversationId)
  const popout = usePopout(t('panel.title'))
  const [listOpen, setListOpen] = useState(false)
  const setMinimized = onMinimize
  // While dragging, the panel follows the pointer without saving every step.
  const [live, setLive] = useState<PanelRect | null>(null)
  const [liveDock, setLiveDock] = useState<number | null>(null)
  const dockRef = useRef<number | null>(null)
  const rect = live ?? fitRect(layout.rect ?? startRect(viewport()), viewport())
  const rectRef = useRef(rect)
  rectRef.current = rect

  // A window made smaller keeps the panel inside it.
  useEffect(() => {
    const onResize = () => setLive((current) => (current ? fitRect(current, viewport()) : null))
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  const title = conversationId ? (chat.data?.title ?? t('panel.title')) : t('panel.newChat')

  const popOut = useCallback(async () => {
    const opened = await popout.open({ width: rect.width, height: rect.height })
    if (!opened) toast.error({ title: t('panel.popOutFailed') })
  }, [popout, rect.width, rect.height, toast, t])

  // The window closed from its own title bar closes the advisor too; brought back to the page,
  // it stays open here.
  const wasPoppedOut = useRef(false)
  const poppingIn = useRef(false)
  const popIn = useCallback(() => {
    poppingIn.current = true
    popout.close()
  }, [popout])
  useEffect(() => {
    if (wasPoppedOut.current && !popout.container && !poppingIn.current) onClose()
    if (!popout.container) poppingIn.current = false
    wasPoppedOut.current = Boolean(popout.container)
  }, [popout.container, onClose])

  const poppedOut = Boolean(popout.container)
  useEffect(() => onPoppedOut(poppedOut), [poppedOut, onPoppedOut])

  const header = (draggable: boolean) => (
    <header
      onPointerDown={
        draggable
          ? (event) => {
              if ((event.target as HTMLElement).closest('button,input,[role="menu"]')) return
              const from = rectRef.current
              startDrag(
                event,
                (dx, dy) =>
                  setLive(fitRect({ ...from, x: from.x + dx, y: from.y + dy }, viewport())),
                () => {
                  onLayout({ ...layout, rect: rectRef.current })
                  setLive(null)
                },
              )
            }
          : undefined
      }
      className={`flex shrink-0 items-center gap-1 border-b border-border-subtle px-2 py-2 ${draggable ? 'cursor-move' : ''}`}
    >
      <HeaderButton
        label={t('panel.newChat')}
        onClick={() => {
          setListOpen(false)
          onConversation(null)
        }}
      >
        <IconNewChat />
      </HeaderButton>
      <span aria-hidden className="mx-1 h-5 w-px shrink-0 bg-border-subtle" />
      <div className="flex min-w-0 flex-1">
        <AdvisorChatTitle
          title={title}
          listOpen={listOpen}
          onToggle={() => setListOpen((open) => !open)}
        />
      </div>
      {conversationId && chat.data && !listOpen ? (
        <AdvisorChatActions
          brandId={brandId}
          chat={chat.data}
          onDeleted={() => onConversation(null)}
        />
      ) : null}
      {!mobile && !poppedOut ? (
        layout.mode === 'float' ? (
          <HeaderButton
            label={t('panel.dock')}
            onClick={() => onLayout({ ...layout, mode: 'dock' })}
          >
            <IconDockRight />
          </HeaderButton>
        ) : (
          <HeaderButton
            label={t('panel.float')}
            onClick={() => onLayout({ ...layout, mode: 'float' })}
          >
            <IconFloatWindow />
          </HeaderButton>
        )
      ) : null}
      {!mobile ? (
        poppedOut ? (
          <HeaderButton label={t('panel.popIn')} onClick={popIn}>
            <IconPopOut className="rotate-180" />
          </HeaderButton>
        ) : (
          <HeaderButton label={t('panel.popOut')} onClick={() => void popOut()}>
            <IconPopOut />
          </HeaderButton>
        )
      ) : null}
      {!mobile && !poppedOut ? (
        <HeaderButton label={t('panel.minimize')} onClick={() => setMinimized(true)}>
          <IconMinimize />
        </HeaderButton>
      ) : null}
      {/* Out in its own window, the window's own close button closes the advisor. */}
      {poppedOut ? null : (
        <HeaderButton label={t('panel.close')} onClick={onClose}>
          <IconClose />
        </HeaderButton>
      )}
    </header>
  )

  const body = listOpen ? (
    <AdvisorChatListView
      brandId={brandId}
      current={conversationId}
      onSelect={(id) => {
        onConversation(id)
        setListOpen(false)
      }}
      onDeleted={(id) => {
        if (id === conversationId) onConversation(null)
      }}
    />
  ) : (
    <AdvisorChat
      brandId={brandId}
      conversationId={conversationId}
      availability={availability}
      onConversation={onConversation}
      onAppLink={onAppLink}
      onWritePost={onWritePost}
      draft={draft}
    />
  )

  if (popout.container)
    return (
      <>
        {createPortal(
          <section
            aria-label={t('panel.title')}
            className="flex h-screen flex-col bg-bg-surface text-text-primary"
          >
            {header(false)}
            {body}
          </section>,
          popout.container,
        )}
        <div className="fixed end-5 bottom-5 z-panel flex items-center gap-2 rounded-pill border border-border-subtle bg-bg-surface px-3 py-2 text-body-sm text-text-secondary shadow-md">
          <IconAdvisor aria-hidden className="text-ai-600" />
          {t('panel.poppedOut')}
          <button
            type="button"
            onClick={popIn}
            className="text-label-sm text-link hover:text-link-hover focus-visible:focus-ring"
          >
            {t('panel.popIn')}
          </button>
        </div>
      </>
    )

  if (minimized && !mobile)
    return (
      <div className="fixed end-5 bottom-5 z-panel flex w-[300px] items-center gap-1 rounded-xl border border-border-subtle bg-bg-surface py-1 ps-3 pe-1 shadow-lg">
        <IconAdvisor aria-hidden className="shrink-0 text-icon-md text-ai-600" />
        <button
          type="button"
          onClick={() => setMinimized(false)}
          className="min-w-0 flex-1 truncate rounded-md px-1 py-1 text-start text-label-md text-text-primary focus-visible:focus-ring"
        >
          {title}
        </button>
        <HeaderButton label={t('panel.restore')} onClick={() => setMinimized(false)}>
          <IconFloatWindow />
        </HeaderButton>
        <HeaderButton label={t('panel.close')} onClick={onClose}>
          <IconClose />
        </HeaderButton>
      </div>
    )

  if (mobile)
    return (
      <section
        aria-label={t('panel.title')}
        className="fixed inset-0 z-panel flex flex-col bg-bg-surface"
      >
        {header(false)}
        {body}
      </section>
    )

  if (layout.mode === 'dock') {
    const width = liveDock ?? clampDock(layout.dockWidth || DOCK_DEFAULT_WIDTH)
    return (
      <section
        aria-label={t('panel.title')}
        style={{ width }}
        className="fixed end-0 top-0 bottom-0 z-panel flex flex-col border-s border-border-subtle bg-bg-surface shadow-lg"
      >
        <div
          role="separator"
          aria-orientation="vertical"
          title={t('panel.resize')}
          onPointerDown={(event) =>
            startDrag(
              event,
              (dx) => {
                dockRef.current = clampDock(width - dx)
                setLiveDock(dockRef.current)
                onDockLive(dockRef.current)
              },
              () => {
                if (dockRef.current !== null) onLayout({ ...layout, dockWidth: dockRef.current })
                dockRef.current = null
                setLiveDock(null)
                onDockLive(null)
              },
            )
          }
          className="absolute inset-y-0 start-0 w-[6px] -translate-x-1/2 cursor-ew-resize"
        />
        {header(false)}
        {body}
      </section>
    )
  }

  return (
    <section
      aria-label={t('panel.title')}
      style={{ left: rect.x, top: rect.y, width: rect.width, height: rect.height }}
      className="fixed z-panel flex flex-col overflow-hidden rounded-xl border border-border-subtle bg-bg-surface shadow-lg"
    >
      {EDGES.map(({ edge, className }) => (
        <div
          key={edge}
          aria-hidden
          title={t('panel.resize')}
          onPointerDown={(event) => {
            const from = rectRef.current
            startDrag(
              event,
              (dx, dy) => setLive(fitRect(resized(from, edge, dx, dy), viewport())),
              () => {
                onLayout({ ...layout, rect: rectRef.current })
                setLive(null)
              },
            )
          }}
          className={`absolute z-[1] ${className}`}
        />
      ))}
      {header(true)}
      {body}
    </section>
  )
}
