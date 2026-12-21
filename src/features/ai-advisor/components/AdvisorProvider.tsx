import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { useAuth } from '@/shared/auth'
import { breakpoint } from '@/shared/styles/tokens'
import { useAdvisorAvailability } from '../api'
import {
  DOCK_DEFAULT_WIDTH,
  clampDock,
  readAdvisorChat,
  readLayout,
  rememberAdvisorChat,
  rememberLayout,
  type PanelLayout,
} from '../model/panelMemory'
import { AdvisorPanel } from './AdvisorPanel'

type AiAdvisorContextValue = {
  /** AI is on for this Workspace and the advisor has a model. */
  available: boolean
  isOpen: boolean
  open: () => void
  close: () => void
  /** Room the docked panel takes on the right, for the page to make way; 0 otherwise. */
  dockedWidth: number
}

const AiAdvisorContext = createContext<AiAdvisorContextValue | null>(null)

export function useAiAdvisor(): AiAdvisorContextValue | null {
  return useContext(AiAdvisorContext)
}

const DESKTOP_QUERY = '(min-width: 768px)'

/**
 * While the advisor is docked, the page has less room than the window. The screen sizes the app
 * is laid out for (`sm:`, `xl:`…, see shared/styles/index.css) then follow the room left, written
 * on <html> as the sizes it still reaches; without it they follow the window as usual.
 */
function useAppWidth(width: number | null) {
  useEffect(() => {
    const root = document.documentElement
    if (width === null) {
      root.removeAttribute('data-app-width')
      return
    }
    const reached = Object.entries(breakpoint)
      .filter(([, min]) => width >= min)
      .map(([name]) => name)
    root.setAttribute('data-app-width', reached.join(' '))
    return () => root.removeAttribute('data-app-width')
  }, [width])
}

/** Holds the one advisor of the app; anyone who sees the Brand may use it. */
export function AiAdvisorProvider({
  brandId,
  onAppLink,
  onWritePost,
  children,
}: {
  brandId: string | null
  /** Opens a screen of the app the advisor linked to. */
  onAppLink: (path: string) => void
  /** Hands a post idea to the content AI; absent where this person may not create posts. */
  onWritePost?: (brief: string) => void
  children: ReactNode
}) {
  const { user } = useAuth()
  const availability = useAdvisorAvailability(brandId)
  const available = Boolean(brandId && availability.data?.enabled)
  const [isOpen, setOpen] = useState(false)
  const [minimized, setMinimized] = useState(false)
  const [layout, setLayout] = useState<PanelLayout>(() => readLayout(user?.id))
  const [conversationId, setConversationId] = useState<string | null>(null)

  useEffect(() => setLayout(readLayout(user?.id)), [user?.id])
  // Each Brand reopens on its own last chat.
  useEffect(() => {
    setConversationId(brandId ? readAdvisorChat(user?.id, brandId) : null)
  }, [brandId, user?.id])

  const changeLayout = useCallback(
    (next: PanelLayout) => {
      setLayout(next)
      rememberLayout(user?.id, next)
    },
    [user?.id],
  )
  const changeConversation = useCallback(
    (id: string | null) => {
      setConversationId(id)
      if (brandId) rememberAdvisorChat(user?.id, brandId, id)
    },
    [brandId, user?.id],
  )

  const open = useCallback(() => {
    setOpen(true)
    setMinimized(false)
  }, [])
  const close = useCallback(() => setOpen(false), [])

  const [desktop, setDesktop] = useState(() => window.matchMedia(DESKTOP_QUERY).matches)
  useEffect(() => {
    const query = window.matchMedia(DESKTOP_QUERY)
    const onChange = () => setDesktop(query.matches)
    query.addEventListener('change', onChange)
    return () => query.removeEventListener('change', onChange)
  }, [])

  const [poppedOut, setPoppedOut] = useState(false)
  const [liveDock, setLiveDock] = useState<number | null>(null)
  const [windowWidth, setWindowWidth] = useState(() => window.innerWidth)
  useEffect(() => {
    const onResize = () => setWindowWidth(window.innerWidth)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  const shown = isOpen && available && brandId !== null && availability.data !== undefined
  // Popped out or minimised, the panel takes no room from the page.
  const dockedWidth =
    shown && desktop && !minimized && !poppedOut && layout.mode === 'dock'
      ? clampDock(liveDock ?? (layout.dockWidth || DOCK_DEFAULT_WIDTH), windowWidth)
      : 0
  useAppWidth(dockedWidth ? windowWidth - dockedWidth : null)

  const value = useMemo(
    () => ({ available, isOpen: shown, open, close, dockedWidth }),
    [available, shown, open, close, dockedWidth],
  )

  return (
    <AiAdvisorContext.Provider value={value}>
      {children}
      {shown && brandId && availability.data ? (
        <AdvisorPanel
          brandId={brandId}
          availability={availability.data}
          layout={layout}
          onLayout={changeLayout}
          conversationId={conversationId}
          onConversation={changeConversation}
          onClose={close}
          minimized={minimized}
          onMinimize={setMinimized}
          onAppLink={onAppLink}
          onWritePost={onWritePost}
          onPoppedOut={setPoppedOut}
          onDockLive={setLiveDock}
        />
      ) : null}
    </AiAdvisorContext.Provider>
  )
}
