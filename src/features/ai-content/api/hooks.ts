import { useCallback, useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  confirmAiOnboarding,
  followUpAiGeneration,
  getAiAvailability,
  deleteAiConversation,
  renameAiConversation,
  getAiConversation,
  getAiConversations,
  getAiOnboarding,
  getAiTemplates,
  getBrandAiProfile,
  postAiSuggestion,
  skipAiOnboarding,
  suggestAiProfile,
  startAiGeneration,
  setAiFeedback,
  stopAiGeneration,
  streamAiGeneration,
  updateBrandAiProfile,
} from './service'
import type { AiConversation, AiConversationSummary, AiLiveText } from './types'

const POLL_MS = 2000
/** A stream that drops is opened again after this, while the turn still runs, so many times. */
const STREAM_RETRY_MS = 2000
const STREAM_RETRIES = 5
/** The history sync takes minutes, so the first-run screen looks now and then. */
const SYNC_POLL_MS = 5000

export const AI_CONTENT_QUERY_KEYS = {
  root: (brandId: string | null) => ['ai-content', brandId] as const,
  availability: (brandId: string | null) =>
    [...AI_CONTENT_QUERY_KEYS.root(brandId), 'availability'] as const,
  templates: (brandId: string | null) =>
    [...AI_CONTENT_QUERY_KEYS.root(brandId), 'templates'] as const,
  profile: (brandId: string | null) => [...AI_CONTENT_QUERY_KEYS.root(brandId), 'profile'] as const,
  onboarding: (brandId: string | null) =>
    [...AI_CONTENT_QUERY_KEYS.root(brandId), 'onboarding'] as const,
  conversations: (brandId: string | null) =>
    [...AI_CONTENT_QUERY_KEYS.root(brandId), 'conversations'] as const,
  conversation: (brandId: string | null, id: string | null) =>
    [...AI_CONTENT_QUERY_KEYS.conversations(brandId), id] as const,
}

export function useAiAvailability(brandId: string | null) {
  return useQuery({
    queryKey: AI_CONTENT_QUERY_KEYS.availability(brandId),
    queryFn: () => getAiAvailability(brandId!),
    enabled: brandId !== null,
    // Credits are spent in other tabs and by teammates too, so opening the AI or coming back to
    // the tab asks again.
    staleTime: 0,
    refetchOnMount: 'always',
    refetchOnWindowFocus: 'always',
  })
}

/** Credits change when a turn is sent and when it finishes. */
export function useRefreshAiAvailability(brandId: string | null) {
  const queryClient = useQueryClient()
  return useCallback(
    () =>
      void queryClient.invalidateQueries({
        queryKey: AI_CONTENT_QUERY_KEYS.availability(brandId),
      }),
    [queryClient, brandId],
  )
}

export function useAiTemplates(brandId: string | null, enabled = true) {
  return useQuery({
    queryKey: AI_CONTENT_QUERY_KEYS.templates(brandId),
    queryFn: () => getAiTemplates(brandId!),
    enabled: brandId !== null && enabled,
  })
}

export function useBrandAiProfile(brandId: string | null, enabled = true) {
  return useQuery({
    queryKey: AI_CONTENT_QUERY_KEYS.profile(brandId),
    queryFn: () => getBrandAiProfile(brandId!),
    enabled: brandId !== null && enabled,
  })
}

export function useUpdateBrandAiProfile() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: updateBrandAiProfile,
    onSuccess: (_, { brandId }) =>
      queryClient.invalidateQueries({ queryKey: AI_CONTENT_QUERY_KEYS.root(brandId) }),
  })
}

export function useAiOnboarding(brandId: string) {
  return useQuery({
    queryKey: AI_CONTENT_QUERY_KEYS.onboarding(brandId),
    queryFn: () => getAiOnboarding(brandId),
    refetchInterval: (query) => (query.state.data?.state === 'syncing' ? SYNC_POLL_MS : false),
  })
}

export const useSuggestAiProfile = () => useMutation({ mutationFn: suggestAiProfile })

/** Answering the screen changes what the button opens, so availability is read again. */
function useOnboardingAnswer<A extends string | { brandId: string }, R>(
  fn: (input: A) => Promise<R>,
) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: (_, input) =>
      queryClient.invalidateQueries({
        queryKey: AI_CONTENT_QUERY_KEYS.root(typeof input === 'string' ? input : input.brandId),
      }),
  })
}

export const useSkipAiOnboarding = () => useOnboardingAnswer(skipAiOnboarding)
export const useConfirmAiOnboarding = () => useOnboardingAnswer(confirmAiOnboarding)

/** A new turn changes the chat and the list of chats, so both are read again. */
function useTurnMutation<A, R extends { conversationId: string }>(fn: (input: A) => Promise<R>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: (_, input) => {
      const brandId = (input as { brandId: string }).brandId
      return queryClient.invalidateQueries({
        queryKey: AI_CONTENT_QUERY_KEYS.conversations(brandId),
      })
    },
  })
}

export const useStartAiGeneration = () => useTurnMutation(startAiGeneration)

/**
 * A message from the composer. Its stand-in shows until the turn does, so this ends with the API's
 * answer instead of waiting for the chat to be read again. A new chat is in the list at once.
 */
export function useSendAiMessage() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: startAiGeneration,
    onSuccess: ({ conversationId }, { brandId, brief }) => {
      const queryKey = AI_CONTENT_QUERY_KEYS.conversations(brandId)
      queryClient.setQueryData<AiConversationSummary[]>(queryKey, (list) =>
        !list || list.some((item) => item.id === conversationId)
          ? list
          : [
              {
                id: conversationId,
                title: Object.values(brief).find((value) => value.trim()) ?? '',
                lastActivityAt: new Date().toISOString(),
                pending: true,
              },
              ...list,
            ],
      )
      void queryClient.invalidateQueries({ queryKey })
    },
  })
}
export const useFollowUpAiGeneration = () => useTurnMutation(followUpAiGeneration)

/** The stopped turn shows as such once its chat is read again. */
export function useStopAiGeneration() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: stopAiGeneration,
    onSuccess: (_, { brandId }) =>
      queryClient.invalidateQueries({ queryKey: AI_CONTENT_QUERY_KEYS.conversations(brandId) }),
  })
}

export function useAiFeedback() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: setAiFeedback,
    onSuccess: (_, { brandId }) =>
      queryClient.invalidateQueries({ queryKey: AI_CONTENT_QUERY_KEYS.conversations(brandId) }),
  })
}

export function usePostAiSuggestion() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: postAiSuggestion,
    onSuccess: (_, { brandId }) =>
      queryClient.invalidateQueries({ queryKey: AI_CONTENT_QUERY_KEYS.conversations(brandId) }),
  })
}

/** The chats; asked again every two seconds while one of them is waiting for the AI. */
export function useAiConversations(brandId: string | null, enabled = true) {
  return useQuery({
    queryKey: AI_CONTENT_QUERY_KEYS.conversations(brandId),
    queryFn: () => getAiConversations(brandId!),
    enabled: brandId !== null && enabled,
    refetchInterval: (query) =>
      query.state.data?.some((conversation) => conversation.pending) ? POLL_MS : false,
  })
}

/** Shows the new name at once; the old one comes back if the API refuses it. */
export function useRenameAiConversation() {
  const queryClient = useQueryClient()
  type Context = { listKey: readonly unknown[]; previous?: AiConversationSummary[] }
  return useMutation<
    AiConversationSummary,
    Error,
    { brandId: string; conversationId: string; title: string },
    Context
  >({
    mutationFn: renameAiConversation,
    onMutate: async ({ brandId, conversationId, title }) => {
      const listKey = AI_CONTENT_QUERY_KEYS.conversations(brandId)
      await queryClient.cancelQueries({ queryKey: listKey, exact: true })
      const previous = queryClient.getQueryData<AiConversationSummary[]>(listKey)
      queryClient.setQueryData<AiConversationSummary[]>(listKey, (list) =>
        list?.map((item) => (item.id === conversationId ? { ...item, title } : item)),
      )
      return { listKey, previous }
    },
    onError: (_, __, context) => {
      if (context?.previous) queryClient.setQueryData(context.listKey, context.previous)
    },
    onSettled: (_, __, { brandId }) =>
      queryClient.invalidateQueries({ queryKey: AI_CONTENT_QUERY_KEYS.conversations(brandId) }),
  })
}

export function useDeleteAiConversation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: deleteAiConversation,
    onSuccess: (_, { brandId, conversationId }) => {
      queryClient.removeQueries({
        queryKey: AI_CONTENT_QUERY_KEYS.conversation(brandId, conversationId),
      })
      return queryClient.invalidateQueries({
        queryKey: AI_CONTENT_QUERY_KEYS.conversations(brandId),
        exact: true,
      })
    },
  })
}

const isUnfinished = (conversation: AiConversation | undefined): boolean =>
  Boolean(conversation?.turns.some((turn) => turn.status === 'queued' || turn.status === 'running'))

/** One chat; asked again every two seconds while a turn is still being made. */
export function useAiConversation(brandId: string | null, conversationId: string | null) {
  return useQuery({
    queryKey: AI_CONTENT_QUERY_KEYS.conversation(brandId, conversationId),
    queryFn: () => getAiConversation(brandId!, conversationId!),
    enabled: brandId !== null && conversationId !== null,
    refetchInterval: (query) => (isUnfinished(query.state.data) ? POLL_MS : false),
  })
}

/**
 * The text of a turn as the AI writes it, while `active`. Nothing while there is none yet, or
 * after a check took it back. A stream that cannot open or drops is tried again a few times; the
 * chat still polls for the result, so a lost stream only loses the live text.
 */
export function useAiLiveText(
  brandId: string | null,
  generationId: string,
  active: boolean,
): AiLiveText | null {
  const [live, setLive] = useState<AiLiveText | null>(null)
  useEffect(() => {
    if (!active || !brandId) return
    const controller = new AbortController()
    let lastSeq = -1
    let ended = false
    let retryTimer: number | undefined
    const listen = (attempt: number) => {
      streamAiGeneration(
        brandId,
        generationId,
        (message) => {
          // Older than what is shown: a replay of the latest event, or a late message.
          if (message.kind !== 'end' && message.seq <= lastSeq) return
          lastSeq = Math.max(lastSeq, message.seq)
          if (message.kind === 'end') ended = true
          else if (message.kind === 'clear') setLive(null)
          else
            setLive(
              message.kind === 'reply'
                ? { kind: 'reply', text: message.text }
                : {
                    kind: 'captions',
                    captions: message.captions,
                  },
            )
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
  }, [active, brandId, generationId])
  // Text from an earlier run of the hook stays out once the turn is no longer running.
  return active ? live : null
}
