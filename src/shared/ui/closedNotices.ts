/**
 * Page notices each person closed, kept in the browser until a set time. Only the notices' keys
 * are stored, nothing of what they say.
 */
const DAY = 86_400_000

const storageKey = (userId: string): string => `socialops.closed-notices.${userId}`

function read(userId: string): Record<string, number> {
  try {
    const stored: unknown = JSON.parse(window.localStorage.getItem(storageKey(userId)) ?? 'null')
    if (!stored || typeof stored !== 'object') return {}
    return Object.fromEntries(
      Object.entries(stored).filter(
        (entry): entry is [string, number] => typeof entry[1] === 'number' && entry[1] > Date.now(),
      ),
    )
  } catch {
    return {}
  }
}

export const isNoticeClosed = (userId: string, key: string): boolean =>
  Object.hasOwn(read(userId), key)

/** Closes a notice for that many days; those whose time is up are dropped on the way. */
export function closeNotice(userId: string, key: string, days: number): void {
  try {
    window.localStorage.setItem(
      storageKey(userId),
      JSON.stringify({ ...read(userId), [key]: Date.now() + days * DAY }),
    )
  } catch {
    // Storage may be full or blocked: the notice still closes until the page is loaded again.
  }
}
