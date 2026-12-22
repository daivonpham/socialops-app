export type AdvisorAvailability = {
  /** AI is on for this Workspace and the advisor has a model. */
  enabled: boolean
  /** Credits are enough for an answer that reads the Brand's figures. */
  canRead: boolean
  webSearch: boolean
  creditsRemaining: number | null
  creditsTotal: number | null
  creditsResetAt: string | null
  readCredits: number
  searchCredits: number
  freeLeftToday: number
  historyDays: number
}

export type AdvisorFile = {
  id: string
  type: 'image' | 'document'
  name: string
  url: string
}

export type AdvisorPostIdea = { title: string; brief: string }
export type AdvisorSource = { url: string; title: string }
export type AdvisorFeedback = 'up' | 'down'

export type AdvisorTurn = {
  id: string
  status: 'queued' | 'running' | 'succeeded' | 'failed'
  question: string
  files: AdvisorFile[]
  answer: string | null
  followUps: string[]
  postIdeas: AdvisorPostIdea[]
  sources: AdvisorSource[]
  credits: number
  errorCode: string | null
  feedback: AdvisorFeedback | null
  createdAt: string
}

/** What a chat is, both in the list and opened. */
type AdvisorChat = {
  id: string
  title: string
  lastActivityAt: string
  pending: boolean
  pinnedAt: string | null
}

export type AdvisorConversationSummary = AdvisorChat & {
  /** The modes the chat was used in: chat for answers, work for posts made. */
  modes: Array<'chat' | 'work'>
}

export type AdvisorConversation = AdvisorChat & {
  turns: AdvisorTurn[]
  /** The posts made in this chat; the chat shows them from the content AI's own reading of it. */
  contentTurns: Array<Pick<AdvisorTurn, 'id' | 'status' | 'errorCode' | 'createdAt'>>
  /** How much of what the advisor is sent the chat fills, 0 to 1. */
  fullness: number
}

export type AskAdvisorInput = {
  message: string
  conversationId?: string
  attachmentIds?: string[]
  screen?: string
}

export type AdvisorAsked = { id: string; conversationId: string }

/** Each message carries all the text so far; `clear` drops it, `end` closes the stream. */
export type AdvisorStreamMessage = { seq: number } & (
  { kind: 'reply'; text: string } | { kind: 'clear' } | { kind: 'end' }
)

/** Pictures and documents: the advisor reads, it edits no clip. */
export const ADVISOR_ATTACHMENT_TYPES: Record<string, 'image' | 'document'> = {
  'image/jpeg': 'image',
  'image/png': 'image',
  'image/webp': 'image',
  'application/pdf': 'document',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'document',
  'text/csv': 'document',
  'text/plain': 'document',
}
export const ADVISOR_ATTACHMENTS_MAX = 5
export const ADVISOR_ATTACHMENT_MAX_BYTES = 10 * 1024 * 1024
export const ADVISOR_MESSAGE_MAX_LENGTH = 4000
