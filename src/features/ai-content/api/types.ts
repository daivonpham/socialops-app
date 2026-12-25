/** Networks the AI writes for. */
export type AiPlatform = 'facebook' | 'instagram' | 'tiktok'

export type AiAvailability = {
  /** The system switch is on and the plan includes AI. */
  enabled: boolean
  /** Credits this person may still use this month; null means no limit. */
  creditsRemaining: number | null
  /** Credits this person has for the month in all; null means no limit. */
  creditsTotal: number | null
  creditsResetAt: string
  /** This person may create posts, and so generate them. */
  canGenerate: boolean
  /** May publish without approval: sees "Publish now" rather than "Send for approval". */
  canPublishDirect: boolean
  canManageChannels: boolean
  /** Facebook Pages, Instagram and TikTok accounts; the dialog shows those of the network it was opened for. */
  pages: Array<{ id: string; name: string; platform: AiPlatform; avatarUrl?: string }>
  /** Connected, but no post can go there: the Facebook user who connected them may only see insights. */
  unpostablePages: Array<{ id: string; name: string; platform: AiPlatform; avatarUrl?: string }>
  hasProfile: boolean
  /** No Brand profile yet, and the first-run screen was neither skipped nor finished. */
  needsOnboarding: boolean
  /** Days a chat is kept after its last turn. */
  historyDays: number
}

export type AiTemplateField = {
  key: string
  label: string
  placeholder?: string
  required: boolean
}
export type AiTemplateOption = {
  key: string
  name: string
  description: string | null
  briefFields: AiTemplateField[]
}

export const AI_TONE_PRESETS = [
  'friendly',
  'professional',
  'playful',
  'inspiring',
  'informative',
] as const
export type AiTonePreset = (typeof AI_TONE_PRESETS)[number]

export type BrandAiProfile = {
  industry: string | null
  products: string | null
  targetAudience: string | null
  tonePreset: AiTonePreset | null
  toneNotes: string | null
  preferredWords: string[]
  bannedWords: string[]
  updatedAt: string | null
}
export type UpdateBrandAiProfileInput = Omit<BrandAiProfile, 'updatedAt'>

/** The profile the AI proposes from the Page's posts, with three topics for the samples. */
export type AiProfileSuggestion = Omit<BrandAiProfile, 'updatedAt' | 'bannedWords'>
export type AiOnboarding = {
  state: 'done' | 'syncing' | 'few_posts' | 'ready'
  suggestion: AiProfileSuggestion | null
}
export type ConfirmAiOnboardingInput = UpdateBrandAiProfileInput

export type StartAiGenerationInput = {
  /** May be on several networks: the AI then splits the request into a post per group. */
  socialAccountIds: string[]
  /** Where the post goes; every account picked must be on it. */
  platform?: AiPlatform
  templateKey?: string
  brief: Record<string, string>
  /** The chat to continue; a new one starts without it. */
  conversationId?: string
  attachmentIds?: string[]
  /**
   * A request of this chat edited and sent again: it and every turn after it leave the chat and
   * what the AI reads. Needs `conversationId`.
   */
  replacesGenerationId?: string
}
export type AiGenerationStarted = { id: string; conversationId: string }

/** Where the caption of a request made without Pages is, in a suggestion's `captions`. */
export const AI_GENERAL_CAPTION_KEY = 'general'

export type AiFeedback = 'up' | 'down'

export type AiGenerationPhase =
  | 'queued'
  | 'analyzing'
  | 'writing'
  | 'image'
  | 'video'
  /** Editing the customer's clips into one video. */
  | 'montage'
  /** Looking at a clip of the customer's to take frames of it. */
  | 'frames'
  | 'checking'
  | 'finishing'
/**
 * What the chat shows of the AI's answer while it is written. Captions are not streamed: they
 * show only once checked. Each message carries everything so far. `clear` takes the answer back
 * (the AI turned to making a post instead); `end` means the turn is over and the chat has its
 * result.
 */
export type AiStreamMessage = { seq: number } & (
  { kind: 'reply'; text: string } | { kind: 'clear' } | { kind: 'end' }
)
export type AiLiveText = { kind: 'reply'; text: string }

/** The AI's picture choice: post the customer's images, make a new one, or none. */
export type AiImageAction = 'none' | 'use_attachment' | 'generate'
export type AiAttachment = {
  id: string
  /** A video only ever comes from the AI: customers send images and documents. */
  type: 'image' | 'video' | 'document'
  name: string
  /** Signed read address, valid for an hour. */
  url: string
}
/** A file of a turn: what was sent, or what the suggestion would post. */
export type AiTurnFile = AiAttachment & {
  /** Sent by the customer with a request, not made by the AI. */
  fromCustomer: boolean
}

export type AiSuggestion = {
  /** Caption by Page id. */
  captions: Record<string, string>
  images: AiTurnFile[]
}

/** What is ready of a suggestion still being made, whichever part came first. */
export type AiPartialSuggestion = {
  /** Null until the captions have passed their checks. */
  captions: Record<string, string> | null
  images: AiTurnFile[]
  /** Images still being made. */
  pendingImages: number
  /** Videos still being made, which take minutes. */
  pendingVideos: number
  /** How far those videos are, 0 to 100, when the provider says. */
  videoProgress: number | null
  /** An edit of the customer's clips is still being made. Absent from an older API. */
  pendingMontage?: boolean
  /** How far the edit has rendered, 0 to 100; null while it is still being planned. */
  montageProgress?: number | null
  /** What the editor is at while it plans the edit. Absent from an older API. */
  montageStage?: AiMontageStage | null
}

export type AiMontageStage = 'reading' | 'choosing' | 'cutting' | 'checking' | 'queued'

/** One turn of a chat: what was asked, and what came back. */
export type AiGeneration = {
  id: string
  conversationId: string | null
  /** A fresh request, "Try another idea", or "Edit again". */
  kind: 'new' | 'retry' | 'edit' | 'post'
  /** The request this is one post of, when the AI split it into posts. */
  parentGenerationId?: string | null
  /** The kind of post the suggestion is. */
  format?: AiPostFormat | null
  /** When the request asked the post to go out; a person still confirms it. */
  publishAt?: string | null
  /** The suggestion breaks the rules of its kind of post, so it cannot be posted. */
  formatErrorCode?: string | null
  /** The posts the AI split the request into, each with its own suggestion; null for one post. */
  posts?: AiGeneration[] | null
  /** A plan the AI proposed; once written, `posts` holds a post for each idea kept, in order. */
  ideas?: AiPlanIdea[] | null
  createdAt: string
  /** When the turn succeeded or failed; null while it runs and on older turns. */
  finishedAt: string | null
  /** What was asked; an edit holds `instruction`. */
  brief: Record<string, string>
  templateKey: string | null
  socialAccountIds: string[]
  platform: AiPlatform
  autoSubmit: boolean
  attachments: AiTurnFile[]
  /** Frames the AI took from the customer's clips, images of the chat from then on. */
  frames: AiTurnFile[]
  /** What the person thought of the suggestion: 👍, 👎 or nothing yet. */
  feedback: AiFeedback | null
  suggestion: AiSuggestion | null
  partial: AiPartialSuggestion | null
  /** The AI only answered in the chat, so this turn has no suggestion. */
  reply: string | null
  status: 'queued' | 'running' | 'succeeded' | 'failed'
  phase: AiGenerationPhase | null
  /** Null until the AI has written the captions and chosen. */
  imageAction: AiImageAction | null
  /** Documents sent with the request whose text could not be read. */
  unreadableFiles: string[]
  /** The writer learned the voice from the Page's best posts. */
  usedBestPosts: boolean
  /** The post made from this turn; set means the suggestion is used. */
  contentId: string | null
  errorCode: string | null
  /** The AI chose to make images and none could be made. */
  imageErrorCode: string | null
  /** New images that could not be made, when others could. */
  missingImages: number
  /** The AI chose to make videos and none could be made. */
  videoErrorCode: string | null
  /** New videos that could not be made, when others could. */
  missingVideos: number
  /** The edit of the customer's clips was asked for and could not be made. */
  montageErrorCode?: string | null
  /** The captions could not be written; the images or video made beside them are kept. */
  captionErrorCode?: string | null
}

export type AiConversationSummary = {
  id: string
  title: string
  lastActivityAt: string
  /** A turn is still being made; such a chat cannot be deleted yet. */
  pending: boolean
  /** When its owner pinned it: listed first and kept past the retention. */
  pinnedAt: string | null
}
export type AiConversation = AiConversationSummary & { turns: AiGeneration[] }

export type AiPostIntent =
  'draft' | 'publish_now' | 'schedule' | 'approval_publish_now' | 'approval_schedule'

export const AI_POST_FORMATS = [
  'facebook_feed',
  'facebook_reel',
  'facebook_story',
  'instagram_feed',
  'instagram_reel',
  'instagram_story',
  'tiktok_video',
  'tiktok_photo',
] as const
export type AiPostFormat = (typeof AI_POST_FORMATS)[number]

export type AiTikTokPrivacyLevel =
  'PUBLIC_TO_EVERYONE' | 'MUTUAL_FOLLOW_FRIENDS' | 'FOLLOWER_OF_CREATOR' | 'SELF_ONLY'
/** The choices TikTok has a person make for each post; none has a default. */
export type AiTikTokChoices = {
  privacyLevel: AiTikTokPrivacyLevel
  allowComment: boolean
  allowDuet: boolean
  allowStitch: boolean
  commercialContent: boolean
  brandOrganic: boolean
  brandContent: boolean
}

/**
 * What "Use" hands to the post screen: it fills the composer with this and saves nothing, and
 * the post it saves carries `generationId`, so the suggestion shows as used.
 */
export type AiSuggestionHandoff = {
  generationId: string
  /** The post screen to open. */
  platform: AiPlatform
  socialAccountIds: string[]
  captions: Record<string, string>
  /** One caption for whichever Pages are picked: the request was made without Pages. */
  generalCaption?: string
  /** Images or videos the AI made or the customer sent; a missing type is an image. */
  images: Array<{ id: string; url: string; name: string; type?: 'image' | 'video' }>
  /** The kind of post the AI made, which the post screen opens on. */
  format?: AiPostFormat | null
  /** When the request asked it to go out, as `YYYY-MM-DDTHH:mm` local time. */
  scheduledAt?: string
}

/** One post of a plan the AI proposed, before it is written. */
export type AiPlanIdea = {
  id: string
  title: string
  /** What the AI is to write and make for this post. */
  instruction: string
  socialAccountIds: string[]
  format: AiPostFormat
  publishAt: string | null
}
