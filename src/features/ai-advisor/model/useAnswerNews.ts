import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { AI_ADVISOR_QUERY_KEYS, useAdvisorConversation, useAdvisorConversations } from '../api'

const STOPPED = 'AI_GENERATION_STOPPED'

export type AssistantNews =
  | { kind: 'waiting' }
  /** An answer of the advisor, content that was made, or a turn that failed. */
  | { kind: 'answered' | 'made' | 'failed'; chatId: string; title: string }

/**
 * What became of the chats nobody is looking at: one is still being answered, or its answer came.
 * An answer stays news until its chat is opened or it is dismissed; one seen as it came is none.
 */
export function useAnswerNews({
  brandId,
  openChat,
  busy,
}: {
  /** Null while the assistant is not available. */
  brandId: string | null
  /** The chat on screen, if any. */
  openChat: string | null
  /** The panel has a request on its way that the list does not show yet. */
  busy: boolean
}): { news: AssistantNews | null; dismiss: () => void } {
  const queryClient = useQueryClient()
  const chats = useAdvisorConversations(brandId).data
  const [done, setDone] = useState<{ brandId: string; chatId: string } | null>(null)
  const seen = useRef<{ brandId: string | null; pending: string[] }>({ brandId, pending: [] })

  useEffect(() => {
    if (!chats) return
    const before = seen.current.brandId === brandId ? seen.current.pending : []
    seen.current = { brandId, pending: chats.filter((chat) => chat.pending).map(({ id }) => id) }
    const finished = chats.find((chat) => !chat.pending && before.includes(chat.id))
    if (!finished || !brandId || finished.id === openChat) return
    // The chat as last read may still show the turn being made.
    void queryClient.invalidateQueries({
      queryKey: AI_ADVISOR_QUERY_KEYS.conversation(brandId, finished.id),
    })
    setDone({ brandId, chatId: finished.id })
  }, [chats, brandId, openChat, queryClient])

  useEffect(() => {
    if (done && done.chatId === openChat) setDone(null)
  }, [done, openChat])

  const doneId = done && done.brandId === brandId ? done.chatId : null
  const chat = useAdvisorConversation(brandId, doneId).data
  const waiting = busy || Boolean(chats?.some((item) => item.pending))
  const dismiss = useCallback(() => setDone(null), [])

  const news = useMemo<AssistantNews | null>(() => {
    if (doneId && chat) {
      const last = [
        ...chat.turns.map((turn) => ({ ...turn, kind: 'answered' as const })),
        ...chat.contentTurns.map((turn) => ({ ...turn, kind: 'made' as const })),
      ]
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
        .at(-1)
      const about = { chatId: doneId, title: chat.title }
      if (last?.status === 'succeeded') return { kind: last.kind, ...about }
      // Stopped by the person: no news to them.
      if (last?.status === 'failed' && last.errorCode !== STOPPED)
        return { kind: 'failed', ...about }
    }
    return waiting ? { kind: 'waiting' } : null
  }, [doneId, chat, waiting])

  return { news, dismiss }
}
