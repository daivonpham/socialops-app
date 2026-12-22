import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  askAdvisor,
  deleteAdvisorConversation,
  getAdvisorAvailability,
  getAdvisorConversation,
  getAdvisorConversations,
  setAdvisorFeedback,
  stopAdvisorTurn,
  streamAdvisorTurn,
  updateAdvisorConversation,
} from './service'
import type { AdvisorConversation, AdvisorFeedback, AskAdvisorInput } from './types'

const POLL_MS = 2000
const STREAM_RETRY_MS = 2000
const STREAM_RETRIES = 5

export const AI_ADVISOR_QUERY_KEYS = {
  root: (brandId: string | null) => ['ai-advisor', brandId] as const,
  availability: (brandId: string | null) =>
    [...AI_ADVISOR_QUERY_KEYS.root(brandId), 'availability'] as const,
  conversations: (brandId: string | null) =>
    [...AI_ADVISOR_QUERY_KEYS.root(brandId), 'conversations'] as const,
  conversation: (brandId: string | null, id: string | null) =>
    [...AI_ADVISOR_QUERY_KEYS.conversations(brandId), id] as const,
}

export function useAdvisorAvailability(brandId: string | null) {
  return useQuery({
    queryKey: AI_ADVISOR_QUERY_KEYS.availability(brandId),
    queryFn: () => getAdvisorAvailability(brandId!),
    enabled: brandId !== null,
    refetchOnWindowFocus: true,
  })
}

/** The chats; asked again every two seconds while one of them is waiting for the AI. */
export function useAdvisorConversations(brandId: string | null, enabled = true) {
  return useQuery({
    queryKey: AI_ADVISOR_QUERY_KEYS.conversations(brandId),
    queryFn: () => getAdvisorConversations(brandId!),
    enabled: brandId !== null && enabled,
    refetchInterval: (query) =>
      query.state.data?.some((conversation) => conversation.pending) ? POLL_MS : false,
  })
}

const isUnfinished = (conversation: AdvisorConversation | undefined): boolean =>
  Boolean(conversation?.turns.some((turn) => turn.status === 'queued' || turn.status === 'running'))

/** One chat; asked again every two seconds while an answer is still being written. */
export function useAdvisorConversation(brandId: string | null, conversationId: string | null) {
  return useQuery({
    queryKey: AI_ADVISOR_QUERY_KEYS.conversation(brandId, conversationId),
    queryFn: () => getAdvisorConversation(brandId!, conversationId!),
    enabled: brandId !== null && conversationId !== null,
    refetchInterval: (query) => (isUnfinished(query.state.data) ? POLL_MS : false),
  })
}

export function useAskAdvisor(brandId: string | null) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: AskAdvisorInput) => askAdvisor(brandId!, input),
    onSuccess: (asked) => {
      void queryClient.invalidateQueries({ queryKey: AI_ADVISOR_QUERY_KEYS.conversations(brandId) })
      void queryClient.invalidateQueries({
        queryKey: AI_ADVISOR_QUERY_KEYS.conversation(brandId, asked.conversationId),
      })
    },
  })
}

/** Refreshes the Credits and chat list once an answer is over. */
export function useAdvisorTurnFinished(brandId: string | null) {
  const queryClient = useQueryClient()
  return () => {
    void queryClient.invalidateQueries({ queryKey: AI_ADVISOR_QUERY_KEYS.availability(brandId) })
    void queryClient.invalidateQueries({ queryKey: AI_ADVISOR_QUERY_KEYS.conversations(brandId) })
  }
}

export function useStopAdvisorTurn(brandId: string | null, conversationId: string | null) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (turnId: string) => stopAdvisorTurn(brandId!, turnId),
    onSettled: () =>
      queryClient.invalidateQueries({
        queryKey: AI_ADVISOR_QUERY_KEYS.conversation(brandId, conversationId),
      }),
  })
}

export function useAdvisorFeedback(brandId: string | null, conversationId: string | null) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ turnId, rating }: { turnId: string; rating: AdvisorFeedback | null }) =>
      setAdvisorFeedback(brandId!, turnId, rating),
    onSettled: () =>
      queryClient.invalidateQueries({
        queryKey: AI_ADVISOR_QUERY_KEYS.conversation(brandId, conversationId),
      }),
  })
}

export function useUpdateAdvisorConversation(brandId: string | null) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...changes }: { id: string; title?: string; pinned?: boolean }) =>
      updateAdvisorConversation(brandId!, id, changes),
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: AI_ADVISOR_QUERY_KEYS.conversations(brandId) }),
  })
}

export function useDeleteAdvisorConversation(brandId: string | null) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => deleteAdvisorConversation(brandId!, id),
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: AI_ADVISOR_QUERY_KEYS.conversations(brandId) }),
  })
}

/**
 * The answer as it is written, while `active`. A stream that cannot open or drops is tried again
 * a few times; the chat still polls for the result, so a lost stream only loses the live text.
 */
export function useAdvisorLiveText(
  brandId: string | null,
  turnId: string,
  active: boolean,
): string | null {
  const [live, setLive] = useState<string | null>(null)
  useEffect(() => {
    if (!active || !brandId) return
    const controller = new AbortController()
    let lastSeq = -1
    let ended = false
    let retryTimer: number | undefined
    const listen = (attempt: number) => {
      streamAdvisorTurn(
        brandId,
        turnId,
        (message) => {
          if (message.kind !== 'end' && message.seq <= lastSeq) return
          lastSeq = Math.max(lastSeq, message.seq)
          if (message.kind === 'end') ended = true
          else if (message.kind === 'clear') setLive(null)
          else setLive(message.text)
        },
        controller.signal,
      )
        .catch(() => undefined)
        .then(() => {
          if (ended || controller.signal.aborted || attempt >= STREAM_RETRIES) return
          retryTimer = window.setTimeout(() => listen(attempt + 1), STREAM_RETRY_MS)
        })
    }
    listen(0)
    return () => {
      controller.abort()
      window.clearTimeout(retryTimer)
    }
  }, [active, brandId, turnId])
  return active ? live : null
}
