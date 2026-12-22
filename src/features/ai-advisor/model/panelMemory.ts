/**
 * Where the advisor panel was left, per person: floating or docked, its place and size, and the
 * chat open on each Brand. Only layout and ids, nothing of what was said.
 */
export type PanelMode = 'float' | 'dock'
export type PanelRect = { x: number; y: number; width: number; height: number }
export type PanelLayout = { mode: PanelMode; rect: PanelRect | null; dockWidth: number }

export const PANEL_MIN_WIDTH = 360
export const PANEL_MIN_HEIGHT = 420
export const DOCK_DEFAULT_WIDTH = 440
/** A docked panel takes at most this share of the window. */
const DOCK_MAX_RATIO = 0.6

/** The width a docked panel takes in a window this wide. */
export const clampDock = (width: number, windowWidth: number) =>
  Math.round(Math.min(Math.max(width, PANEL_MIN_WIDTH), windowWidth * DOCK_MAX_RATIO))
const DEFAULT_LAYOUT: PanelLayout = { mode: 'float', rect: null, dockWidth: DOCK_DEFAULT_WIDTH }

const layoutKey = (userId: string): string => `socialops.advisor-layout.${userId}`
const chatKey = (userId: string, brandId: string): string =>
  `socialops.advisor-chat.${userId}.${brandId}`

const isNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value)

export function readLayout(userId: string | undefined): PanelLayout {
  if (!userId) return DEFAULT_LAYOUT
  try {
    const stored: unknown = JSON.parse(window.localStorage.getItem(layoutKey(userId)) ?? 'null')
    if (!stored || typeof stored !== 'object') return DEFAULT_LAYOUT
    const { mode, rect, dockWidth } = stored as Record<string, unknown>
    const box = rect as Record<string, unknown> | null
    return {
      mode: mode === 'dock' ? 'dock' : 'float',
      rect:
        box && isNumber(box.x) && isNumber(box.y) && isNumber(box.width) && isNumber(box.height)
          ? { x: box.x, y: box.y, width: box.width, height: box.height }
          : null,
      dockWidth: isNumber(dockWidth) ? dockWidth : DOCK_DEFAULT_WIDTH,
    }
  } catch {
    return DEFAULT_LAYOUT
  }
}

export function rememberLayout(userId: string | undefined, layout: PanelLayout): void {
  if (!userId) return
  try {
    window.localStorage.setItem(layoutKey(userId), JSON.stringify(layout))
  } catch {
    // Storage may be off; the panel then opens where it starts.
  }
}

export function readAdvisorChat(userId: string | undefined, brandId: string): string | null {
  if (!userId) return null
  try {
    return window.localStorage.getItem(chatKey(userId, brandId)) || null
  } catch {
    return null
  }
}

export function rememberAdvisorChat(
  userId: string | undefined,
  brandId: string,
  conversationId: string | null,
): void {
  if (!userId) return
  try {
    if (conversationId) window.localStorage.setItem(chatKey(userId, brandId), conversationId)
    else window.localStorage.removeItem(chatKey(userId, brandId))
  } catch {
    // Storage may be off; the panel then opens on a new chat.
  }
}

/** Keeps a floating panel inside the window, at least its minimum size. */
export function fitRect(rect: PanelRect, viewport: { width: number; height: number }): PanelRect {
  const width = Math.min(Math.max(rect.width, PANEL_MIN_WIDTH), viewport.width - 16)
  const height = Math.min(Math.max(rect.height, PANEL_MIN_HEIGHT), viewport.height - 16)
  return {
    width,
    height,
    x: Math.min(Math.max(rect.x, 8), viewport.width - width - 8),
    y: Math.min(Math.max(rect.y, 8), viewport.height - height - 8),
  }
}

/** Bottom right, above the launcher's corner. */
export function startRect(viewport: { width: number; height: number }): PanelRect {
  const width = 420
  const height = Math.min(640, viewport.height - 48)
  return fitRect(
    { width, height, x: viewport.width - width - 24, y: viewport.height - height - 24 },
    viewport,
  )
}

/** Chat asks the advisor; work has the content AI make and post (`AI_UNIFIED_ASSISTANT_PLAN.md`). */
export type AssistantMode = 'chat' | 'work'

const modeKey = (userId: string): string => `socialops.assistant-mode.${userId}`

/** The mode last chosen, chat until one is. */
export function readMode(userId: string | undefined): AssistantMode {
  if (!userId) return 'chat'
  try {
    return window.localStorage.getItem(modeKey(userId)) === 'work' ? 'work' : 'chat'
  } catch {
    return 'chat'
  }
}

export function rememberMode(userId: string | undefined, mode: AssistantMode): void {
  if (!userId) return
  try {
    window.localStorage.setItem(modeKey(userId), mode)
  } catch {
    // Storage may be off; the chat then starts in chat mode.
  }
}
