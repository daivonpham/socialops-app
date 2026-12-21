import { apiClient } from '@/shared/api/client'
import { readEventStream } from '@/shared/api/eventStream'
import type { CommonApiResponse } from '@/shared/api/types'
import type {
  AdvisorAsked,
  AdvisorAvailability,
  AdvisorConversation,
  AdvisorConversationSummary,
  AdvisorFeedback,
  AdvisorFile,
  AdvisorStreamMessage,
  AdvisorTurn,
  AskAdvisorInput,
} from './types'

const base = (brandId: string) => `/brands/${brandId}/ai/advisor`

export async function getAdvisorAvailability(brandId: string) {
  return (
    await apiClient.get<CommonApiResponse<AdvisorAvailability>>(`${base(brandId)}/availability`)
  ).data.data
}

export async function askAdvisor(brandId: string, input: AskAdvisorInput) {
  return (await apiClient.post<CommonApiResponse<AdvisorAsked>>(`${base(brandId)}/messages`, input))
    .data.data
}

export async function getAdvisorTurn(brandId: string, turnId: string) {
  return (await apiClient.get<CommonApiResponse<AdvisorTurn>>(`${base(brandId)}/turns/${turnId}`))
    .data.data
}

export async function stopAdvisorTurn(brandId: string, turnId: string) {
  await apiClient.post(`${base(brandId)}/turns/${turnId}/stop`, {})
}

export async function setAdvisorFeedback(
  brandId: string,
  turnId: string,
  rating: AdvisorFeedback | null,
) {
  await apiClient.put(`${base(brandId)}/turns/${turnId}/feedback`, { rating })
}

export async function getAdvisorConversations(brandId: string) {
  return (
    await apiClient.get<CommonApiResponse<AdvisorConversationSummary[]>>(
      `${base(brandId)}/conversations`,
    )
  ).data.data
}

export async function getAdvisorConversation(brandId: string, conversationId: string) {
  return (
    await apiClient.get<CommonApiResponse<AdvisorConversation>>(
      `${base(brandId)}/conversations/${conversationId}`,
    )
  ).data.data
}

export async function updateAdvisorConversation(
  brandId: string,
  conversationId: string,
  changes: { title?: string; pinned?: boolean },
) {
  return (
    await apiClient.patch<CommonApiResponse<AdvisorConversationSummary>>(
      `${base(brandId)}/conversations/${conversationId}`,
      changes,
    )
  ).data.data
}

export async function deleteAdvisorConversation(brandId: string, conversationId: string) {
  await apiClient.delete(`${base(brandId)}/conversations/${conversationId}`)
}

/** Signs a PUT address, sends the file there, then has the API check what arrived. */
export async function uploadAdvisorFile(
  brandId: string,
  file: File,
  mimeType: string,
  signal?: AbortSignal,
) {
  const started = (
    await apiClient.post<CommonApiResponse<{ id: string; uploadUrl: string }>>(
      `${base(brandId)}/attachments`,
      { name: file.name, mimeType, sizeBytes: file.size },
      { signal },
    )
  ).data.data
  try {
    const response = await fetch(started.uploadUrl, {
      method: 'PUT',
      headers: { 'Content-Type': mimeType },
      body: file,
      signal,
    })
    if (!response.ok) throw new Error('Attachment upload failed')
  } catch (error) {
    void releaseAdvisorFile(brandId, started.id).catch(() => undefined)
    throw error
  }
  return (
    await apiClient.post<CommonApiResponse<AdvisorFile>>(
      `${base(brandId)}/attachments/${started.id}/finalize`,
      {},
      { signal },
    )
  ).data.data
}

export async function releaseAdvisorFile(brandId: string, attachmentId: string) {
  await apiClient.delete(`${base(brandId)}/attachments/${attachmentId}`)
}

export function streamAdvisorTurn(
  brandId: string,
  turnId: string,
  onMessage: (message: AdvisorStreamMessage) => void,
  signal: AbortSignal,
) {
  return readEventStream(
    `${base(brandId)}/turns/${turnId}/stream`,
    (message) => {
      if (
        typeof message === 'object' &&
        message !== null &&
        'kind' in message &&
        'seq' in message &&
        typeof message.seq === 'number'
      )
        onMessage(message as AdvisorStreamMessage)
    },
    signal,
  )
}
