import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { useSearchParams } from 'react-router-dom'
import { useAiAvailability, type AiPlatform, type AiSuggestionHandoff } from '@/features/ai-content'
import { useAuth } from '@/shared/auth'
import { breakpoint } from '@/shared/styles/tokens'
import { useAdvisorAvailability } from '../api'
import { useAnswerNews, type AssistantNews } from '../model/useAnswerNews'
import {
  DOCK_DEFAULT_WIDTH,
  clampDock,
  readAdvisorChat,
  readLayout,
  readMode,
  rememberAdvisorChat,
  rememberLayout,
  rememberMode,
  type AssistantMode,
  type PanelLayout,
} from '../model/panelMemory'
import { AdvisorPanel } from './AdvisorPanel'

/** What the chat opens on: a chat to show, or a mode. */
export type AssistantOpen = { chatId?: string; mode?: AssistantMode }

type AiAdvisorContextValue = {
  /** AI is on and this person may chat with the advisor, make posts, or both. */
  available: boolean
  isOpen: boolean
  open: (options?: AssistantOpen) => void
  close: () => void
  /** What the robot tells while the panel is closed: an answer on its way, or one that is ready. */
  news: AssistantNews | null
  dismissNews: () => void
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

/**
 * Holds the one AI chat of the app (`AI_UNIFIED_ASSISTANT_PLAN.md`): the advisor, which anyone who
 * sees the Brand may ask, and the content AI's work mode for those who may make posts.
 * `?aiChat=<id>` on any screen opens that chat.
 */
export function AiAdvisorProvider({
  brandId,
  platform,
  onAppLink,
  onOpenContent,
  onUseSuggestion,
  onCreated,
  children,
}: {
  brandId: string | null
  /** The network of the screen, which work mode starts on. */
  platform: AiPlatform
  /** Opens a screen of the app the advisor linked to. */
  onAppLink: (path: string) => void
  onOpenContent: (contentId: string, platform: AiPlatform) => void
  onUseSuggestion: (suggestion: AiSuggestionHandoff) => void
  onCreated: () => void
  children: ReactNode
}) {
  const { user } = useAuth()
  const availability = useAdvisorAvailability(brandId)
  const contentQuery = useAiAvailability(brandId)
  const contentData = contentQuery.data
  const content = contentData?.enabled && contentData.canGenerate ? contentData : null
  const advisor = availability.data?.enabled ? availability.data : null
  const available = Boolean(brandId && (advisor || content))
  const [mode, setMode] = useState<AssistantMode>(() => readMode(user?.id))
  useEffect(() => setMode(readMode(user?.id)), [user?.id])
  const changeMode = useCallback(
    (next: AssistantMode) => {
      setMode(next)
      rememberMode(user?.id, next)
    },
    [user?.id],
  )
  const [isOpen, setOpen] = useState(false)
  // Once opened the panel stays mounted, out of sight while closed, so what it is sending goes on.
  const [opened, setOpened] = useState(false)
  const [busy, setBusy] = useState(false)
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

  const open = useCallback(
    (options: AssistantOpen = {}) => {
      if (options.chatId) changeConversation(options.chatId)
      if (options.mode) changeMode(options.mode)
      setOpen(true)
      setOpened(true)
    },
    [changeConversation, changeMode],
  )

  // A link to a chat, such as a notification's, opens it on any screen.
  const [searchParams, setSearchParams] = useSearchParams()
  const linkedChat = searchParams.get('aiChat')
  useEffect(() => {
    if (!linkedChat || !available) return
    open({ chatId: linkedChat })
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current)
        next.delete('aiChat')
        return next
      },
      { replace: true },
    )
  }, [available, linkedChat, open, setSearchParams])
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

  const shown = isOpen && available && brandId !== null
  // Popped out, the panel takes no room from the page.
  const dockedWidth =
    shown && desktop && !poppedOut && layout.mode === 'dock'
      ? clampDock(liveDock ?? (layout.dockWidth || DOCK_DEFAULT_WIDTH), windowWidth)
      : 0
  useAppWidth(dockedWidth ? windowWidth - dockedWidth : null)

  const { news, dismiss: dismissNews } = useAnswerNews({
    brandId: available ? brandId : null,
    openChat: shown ? conversationId : null,
    busy,
  })

  const value = useMemo(
    () => ({ available, isOpen: shown, open, close, news, dismissNews, dockedWidth }),
    [available, shown, open, close, news, dismissNews, dockedWidth],
  )

  return (
    <AiAdvisorContext.Provider value={value}>
      {children}
      {opened && available && brandId ? (
        <AdvisorPanel
          brandId={brandId}
          availability={advisor}
          layout={layout}
          onLayout={changeLayout}
          conversationId={conversationId}
          onConversation={changeConversation}
          open={isOpen}
          onClose={close}
          onBusy={setBusy}
          onAppLink={onAppLink}
          content={{ availability: content, platform, onOpenContent, onUseSuggestion, onCreated }}
          mode={mode}
          onMode={changeMode}
          onPoppedOut={setPoppedOut}
          onDockLive={setLiveDock}
        />
      ) : null}
    </AiAdvisorContext.Provider>
  )
}
