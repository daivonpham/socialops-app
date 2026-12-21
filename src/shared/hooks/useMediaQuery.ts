import { useCallback, useSyncExternalStore } from 'react'

/**
 * Whether a CSS media query matches, kept in step as the window changes. For layout that CSS
 * alone cannot switch, such as what a third-party widget renders. False where there is no
 * `matchMedia`, as in tests.
 */
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      if (typeof window === 'undefined' || !window.matchMedia) return () => undefined
      const list = window.matchMedia(query)
      list.addEventListener('change', onChange)
      return () => list.removeEventListener('change', onChange)
    },
    [query],
  )
  return useSyncExternalStore(
    subscribe,
    () =>
      typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(query).matches : false,
    () => false,
  )
}

/** Below Tailwind's `md` (768px): a phone. */
export const PHONE_QUERY = '(max-width: 767.98px)'

/** The sizes the app's room still reaches while a panel is docked beside it; null otherwise. */
function readAppWidth(): string | null {
  return typeof document === 'undefined'
    ? null
    : document.documentElement.getAttribute('data-app-width')
}

function subscribeAppWidth(onChange: () => void) {
  if (typeof MutationObserver === 'undefined') return () => undefined
  const observer = new MutationObserver(onChange)
  observer.observe(document.documentElement, { attributeFilter: ['data-app-width'] })
  return () => observer.disconnect()
}

/**
 * Whether the page is laid out as on a phone: the window is phone-sized, or a panel docked beside
 * the app (the AI advisor) leaves it less room than `md`, as CSS's `max-md:` reads it.
 */
export function useAppIsPhone(): boolean {
  const phoneWindow = useMediaQuery(PHONE_QUERY)
  const appWidth = useSyncExternalStore(subscribeAppWidth, readAppWidth, () => null)
  return appWidth === null ? phoneWindow : !appWidth.split(' ').includes('md')
}
