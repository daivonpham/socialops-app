/**
 * Which chat was open when the AI dialog closed, per person and Brand, so opening it again lands
 * in the same place (D14): that chat, or a new one when a new chat was open.
 */
const keyOf = (userId: string, brandId: string): string => `socialops.ai-chat.${userId}.${brandId}`

/** The chat to reopen; `null` for a new chat. */
export function readOpenChat(userId: string | undefined, brandId: string): string | null {
  if (!userId) return null
  try {
    return window.localStorage.getItem(keyOf(userId, brandId)) || null
  } catch {
    return null
  }
}

export function rememberOpenChat(
  userId: string | undefined,
  brandId: string,
  conversationId: string | null,
): void {
  if (!userId) return
  try {
    if (conversationId) window.localStorage.setItem(keyOf(userId, brandId), conversationId)
    else window.localStorage.removeItem(keyOf(userId, brandId))
  } catch {
    // Storage may be off; the dialog then opens on a new chat.
  }
}

const autoSubmitKeyOf = (userId: string, brandId: string): string =>
  `socialops.ai-auto-submit.${userId}.${brandId}`

/** "Send for approval" as the person last left it, per Brand: a choice of how they work. */
export function readAutoSubmit(userId: string | undefined, brandId: string): boolean {
  if (!userId) return false
  try {
    return window.localStorage.getItem(autoSubmitKeyOf(userId, brandId)) === '1'
  } catch {
    return false
  }
}

export function rememberAutoSubmit(userId: string | undefined, brandId: string, on: boolean): void {
  if (!userId) return
  try {
    if (on) window.localStorage.setItem(autoSubmitKeyOf(userId, brandId), '1')
    else window.localStorage.removeItem(autoSubmitKeyOf(userId, brandId))
  } catch {
    // Storage may be off; the switch then starts off.
  }
}

const pagesKeyOf = (userId: string, brandId: string): string =>
  `socialops.ai-pages.${userId}.${brandId}`

/** The Pages last chosen in the dialog, per person and Brand, so a reload keeps them. */
export function readChosenPages(userId: string | undefined, brandId: string): string[] {
  if (!userId) return []
  try {
    const stored: unknown = JSON.parse(
      window.localStorage.getItem(pagesKeyOf(userId, brandId)) ?? '[]',
    )
    return Array.isArray(stored) ? stored.filter((id): id is string => typeof id === 'string') : []
  } catch {
    return []
  }
}

export function rememberChosenPages(
  userId: string | undefined,
  brandId: string,
  pageIds: string[],
): void {
  if (!userId) return
  try {
    if (pageIds.length)
      window.localStorage.setItem(pagesKeyOf(userId, brandId), JSON.stringify(pageIds))
    else window.localStorage.removeItem(pagesKeyOf(userId, brandId))
  } catch {
    // Storage may be off; the dialog then opens with no Page chosen.
  }
}

/** What was typed and not sent, per chat; a new chat keeps its own under `new`. */
const draftKeyOf = (userId: string, brandId: string, conversationId: string | null): string =>
  `socialops.ai-draft.${userId}.${brandId}.${conversationId ?? 'new'}`

export function readDraft(
  userId: string | undefined,
  brandId: string,
  conversationId: string | null,
): string {
  if (!userId) return ''
  try {
    return window.localStorage.getItem(draftKeyOf(userId, brandId, conversationId)) ?? ''
  } catch {
    return ''
  }
}

/** Kept while there is text; an empty box, or one that was sent, leaves nothing behind. */
export function rememberDraft(
  userId: string | undefined,
  brandId: string,
  conversationId: string | null,
  text: string,
): void {
  if (!userId) return
  try {
    const key = draftKeyOf(userId, brandId, conversationId)
    if (text.trim()) window.localStorage.setItem(key, text)
    else window.localStorage.removeItem(key)
  } catch {
    // Storage may be off; the text then only lives while the dialog is open.
  }
}

/** A new chat got its id: what was typed there meanwhile goes with it. */
export function moveDraft(
  userId: string | undefined,
  brandId: string,
  from: string,
  to: string,
): void {
  const text = readDraft(userId, brandId, from)
  rememberDraft(userId, brandId, from, '')
  if (text) rememberDraft(userId, brandId, to, text)
}
