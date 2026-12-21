import { useCallback, useEffect, useRef, useState } from 'react'

type DocumentPip = {
  requestWindow: (options: {
    width: number
    height: number
    /** Hides Chrome's own "back to tab": the panel has its own, which keeps the advisor open. */
    disallowReturnToOpener?: boolean
  }) => Promise<Window>
}

const pipOf = (): DocumentPip | null =>
  (window as Window & { documentPictureInPicture?: DocumentPip }).documentPictureInPicture ?? null

/** Copies the page's styles into the other window, and keeps copying those added later. */
function mirrorStyles(target: Document): () => void {
  const copy = (node: Node) => {
    if (
      node instanceof HTMLStyleElement ||
      (node instanceof HTMLLinkElement && node.rel === 'stylesheet')
    )
      target.head.appendChild(node.cloneNode(true))
  }
  document.head.childNodes.forEach(copy)
  // Ant Design writes its styles as components first show, so new ones keep coming.
  const observer = new MutationObserver((changes) => {
    for (const change of changes) {
      if (change.type === 'childList') change.addedNodes.forEach(copy)
      else if (change.target.parentNode instanceof HTMLStyleElement) {
        target.head.querySelectorAll('style').forEach((style) => style.remove())
        document.head.querySelectorAll('style').forEach(copy)
      }
    }
  })
  observer.observe(document.head, { childList: true, subtree: true, characterData: true })
  target.documentElement.className = document.documentElement.className
  target.documentElement.lang = document.documentElement.lang
  target.body.className = document.body.className
  return () => observer.disconnect()
}

/**
 * The advisor in a window of its own that stays above other apps: Document Picture-in-Picture in
 * Chrome and Edge, a small popup window elsewhere. Returns the element to render into while open.
 */
export function usePopout(title: string) {
  const [container, setContainer] = useState<HTMLElement | null>(null)
  const windowRef = useRef<Window | null>(null)
  const cleanup = useRef<() => void>(() => undefined)

  const close = useCallback(() => {
    cleanup.current()
    cleanup.current = () => undefined
    windowRef.current?.close()
    windowRef.current = null
    setContainer(null)
  }, [])

  const open = useCallback(
    async (size: { width: number; height: number }): Promise<boolean> => {
      if (windowRef.current) return true
      let popup: Window | null = null
      try {
        const pip = pipOf()
        popup = pip
          ? await pip.requestWindow({ ...size, disallowReturnToOpener: true })
          : window.open(
              '',
              'socialops-advisor',
              `popup,width=${Math.round(size.width)},height=${Math.round(size.height)}`,
            )
      } catch {
        popup = null
      }
      if (!popup) return false
      popup.document.title = title
      const unmirror = mirrorStyles(popup.document)
      const root = popup.document.createElement('div')
      root.className = 'h-screen'
      popup.document.body.replaceChildren(root)
      popup.document.body.style.margin = '0'
      const onGone = () => {
        unmirror()
        windowRef.current = null
        setContainer(null)
      }
      popup.addEventListener('pagehide', onGone, { once: true })
      cleanup.current = () => {
        popup?.removeEventListener('pagehide', onGone)
        unmirror()
      }
      windowRef.current = popup
      setContainer(root)
      return true
    },
    [title],
  )

  useEffect(() => close, [close])

  return { container, open, close }
}
