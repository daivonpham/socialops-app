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
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/shared/auth'
import { ClickWave, Tooltip } from '@/shared/ui'
import { useAiAvailability, type AiPlatform, type AiSuggestionHandoff } from '../api'
import launcherRobot from '@/assets/ai/assistant-launcher.svg'
import { rememberDraft, rememberOpenChat } from '../model/chatMemory'
import { AiCreateModal } from './AiCreateModal'

/** What the chat opens with: the network and Page the screen is on, or a chat to show. */
export type AiAssistantOpen = {
  platform?: AiPlatform
  defaultPageId?: string
  chatId?: string | null
  /** Starts a new chat with this request typed in, to send or change (the advisor's post ideas). */
  message?: string
}

type AiAssistantContextValue = {
  /** AI is on for this Brand and this person may create posts. */
  available: boolean
  isOpen: boolean
  open: (options?: AiAssistantOpen) => void
}

const AiAssistantContext = createContext<AiAssistantContextValue | null>(null)

/** The app's one AI chat, if the shell provides it; null where it does not (tests, isolated screens). */
export function useAiAssistant(): AiAssistantContextValue | null {
  return useContext(AiAssistantContext)
}

/**
 * Holds the one AI chat of the app, so the corner robot and a notification both
 * open the same dialog. `?aiChat=<id>` on any screen opens that chat.
 */
export function AiAssistantProvider({
  brandId,
  platform,
  onOpenContent,
  onUseSuggestion,
  onCreated,
  children,
}: {
  brandId: string | null
  /** The network of the screen, used when the chat is opened without one. */
  platform: AiPlatform
  onOpenContent: (contentId: string, platform: AiPlatform) => void
  onUseSuggestion: (suggestion: AiSuggestionHandoff) => void
  onCreated: () => void
  children: ReactNode
}) {
  const availability = useAiAvailability(brandId)
  const data = availability.data
  const available = Boolean(brandId && data?.enabled && data.canGenerate)
  const [opened, setOpened] = useState<AiAssistantOpen | null>(null)
  const { user } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const linkedChat = searchParams.get('aiChat')

  const open = useCallback(
    (options: AiAssistantOpen = {}) => {
      // The dialog opens on the chat it remembers, so a chat asked for becomes the remembered one.
      if (options.chatId && brandId) rememberOpenChat(user?.id, brandId, options.chatId)
      if (options.message && brandId) {
        rememberOpenChat(user?.id, brandId, null)
        rememberDraft(user?.id, brandId, null, options.message)
      }
      setOpened(options)
    },
    [brandId, user?.id],
  )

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

  // Another Brand has its own chats: whatever was open closes.
  useEffect(() => setOpened(null), [brandId])

  const value = useMemo(
    () => ({ available, isOpen: opened !== null, open }),
    [available, opened, open],
  )

  return (
    <AiAssistantContext.Provider value={value}>
      {children}
      {opened && available && brandId && data ? (
        <AiCreateModal
          brandId={brandId}
          platform={opened.platform ?? platform}
          availability={data}
          defaultPageId={opened.defaultPageId}
          onOpenContent={(contentId, contentPlatform) => {
            setOpened(null)
            onOpenContent(contentId, contentPlatform)
          }}
          onUseSuggestion={(suggestion) => {
            setOpened(null)
            onUseSuggestion(suggestion)
          }}
          onCreated={onCreated}
          onClose={() => setOpened(null)}
        />
      ) : null}
    </AiAssistantContext.Provider>
  )
}

/**
 * The AI robot in the bottom corner of every screen: opens the chat at once. Hidden while
 * the chat is open, and where AI is off or this person may not create posts.
 */
export function AiAssistantLauncher({ hidden = false }: { hidden?: boolean }) {
  const { t } = useTranslation('aiContent')
  const assistant = useAiAssistant()
  const shown = Boolean(assistant?.available && !assistant.isOpen && !hidden)
  if (!assistant || !shown) return null
  return (
    <div className="pointer-events-none fixed end-5 bottom-5 z-header md:end-8 md:bottom-8">
      <Tooltip title={t('launcher.label')} placement="left">
        <span className="pointer-events-auto inline-flex">
          <ClickWave>
            <button
              type="button"
              aria-label={t('launcher.label')}
              onClick={() => assistant.open()}
              className="flex size-[120px] items-center justify-center rounded-pill transition-[filter,transform] duration-fast hover:-translate-y-[2px] hover:brightness-105 focus-visible:focus-ring active:translate-y-0 active:brightness-95"
            >
              {/* Its eyes blink and its sparks flicker, drawn in the file itself. */}
              <img src={launcherRobot} alt="" draggable={false} className="size-full" />
            </button>
          </ClickWave>
        </span>
      </Tooltip>
    </div>
  )
}
