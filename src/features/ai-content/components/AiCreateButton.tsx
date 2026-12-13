import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/shared/auth'
import { ClickWave } from '@/shared/ui'
import { useAiAvailability, type AiPlatform, type AiSuggestionHandoff } from '../api'
import { AiCreateModal } from './AiCreateModal'
import { useAiAssistant } from './AiAssistant'
import { AiMark } from './AiMark'
import { useRunningBorder } from './useRunningBorder'
import { rememberOpenChat } from '../model/chatMemory'

/**
 * Sits beside "Create post". Shows only when AI is switched on and this person may create posts,
 * and looks different on purpose: the `ai` gradient, the sparkle and a Beta tag. Inside the app
 * shell it opens the shared AI chat; on its own it keeps a dialog of its own.
 */
export function AiCreateButton({
  brandId,
  platform,
  defaultPageId,
  onOpenContent,
  onUseSuggestion,
  onCreated,
  className = '',
  openChatId = null,
  onChatOpened,
}: {
  brandId: string | null
  /** The network the post is for: the dialog starts on its accounts. */
  platform: AiPlatform
  defaultPageId?: string
  onOpenContent: (contentId: string, platform: AiPlatform) => void
  /** "Use" on a suggestion: open the post screen filled with it. */
  onUseSuggestion: (suggestion: AiSuggestionHandoff) => void
  onCreated: () => void
  /** Width and placement from the toolbar it sits in, e.g. full width on a phone. */
  className?: string
  /** Opens the dialog on this chat, e.g. from a notification; `onChatOpened` then clears it. */
  openChatId?: string | null
  onChatOpened?: () => void
}) {
  const { t } = useTranslation('aiContent')
  const assistant = useAiAssistant()
  const availability = useAiAvailability(brandId)
  const [open, setOpen] = useState(false)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const data = availability.data
  const shown = Boolean(brandId && data?.enabled && data.canGenerate)
  useRunningBorder(buttonRef, shown)
  const { user } = useAuth()
  useEffect(() => {
    if (!openChatId || !brandId || !shown) return
    if (assistant) assistant.open({ platform, defaultPageId, chatId: openChatId })
    else {
      // The dialog opens on the chat it remembers, so this chat becomes the remembered one.
      rememberOpenChat(user?.id, brandId, openChatId)
      setOpen(true)
    }
    onChatOpened?.()
  }, [assistant, brandId, defaultPageId, onChatOpened, openChatId, platform, shown, user?.id])
  if (!brandId || !data?.enabled || !data.canGenerate) return null

  return (
    <>
      <ClickWave>
        <button
          ref={buttonRef}
          type="button"
          onClick={() => (assistant ? assistant.open({ platform, defaultPageId }) : setOpen(true))}
          className={`app-ai-running-border inline-flex h-[36px] items-center justify-center gap-2 whitespace-nowrap rounded-lg px-4 text-label-md text-text-inverse shadow-[0_4px_14px_-4px] shadow-ai-500/60 transition-[filter,box-shadow] duration-fast hover:brightness-110 hover:shadow-ai-500/80 focus-visible:focus-ring active:brightness-95 ${className}`}
        >
          <AiMark tone="white" className="w-[20px]" />
          {t('button')}
          {/* Dropped on a phone, where the button has half a row. */}
          <span className="hidden rounded-full border border-bg-surface/40 bg-bg-surface/20 px-2 text-caption font-medium sm:inline">
            {t('beta')}
          </span>
        </button>
      </ClickWave>
      {open && !assistant ? (
        <AiCreateModal
          brandId={brandId}
          platform={platform}
          availability={data}
          defaultPageId={defaultPageId}
          onOpenContent={(contentId, platform) => {
            setOpen(false)
            onOpenContent(contentId, platform)
          }}
          onUseSuggestion={(suggestion) => {
            setOpen(false)
            onUseSuggestion(suggestion)
          }}
          onCreated={onCreated}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </>
  )
}
