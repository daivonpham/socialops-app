import { useCallback, useEffect, useRef, useState } from 'react'
import { motion } from '@/shared/styles/tokens'

// Each area has its own layout, so the choice lives here to stay the same when moving between them.
let keptOpen = true

/** The desktop sidebar: kept open or collapsed, and opened for a moment while hovered. */
export function useDesktopSidebar() {
  const [open, setOpenState] = useState(keptOpen)
  const [hover, setHover] = useState(false)
  const closeTimer = useRef<number | null>(null)

  const clearTimer = useCallback(() => {
    if (closeTimer.current !== null) window.clearTimeout(closeTimer.current)
    closeTimer.current = null
  }, [])

  useEffect(() => clearTimer, [clearTimer])

  const setOpen = useCallback((next: boolean) => {
    keptOpen = next
    setOpenState(next)
  }, [])

  const onPreviewOpen = () => {
    clearTimer()
    if (!open) setHover(true)
  }

  const onPreviewClose = () => {
    clearTimer()
    // Brief delay so moving between the TopBar rail and Sidebar does not flicker shut.
    closeTimer.current = window.setTimeout(() => {
      setHover(false)
      closeTimer.current = null
    }, motion.duration.fast)
  }

  const toggle = () => {
    clearTimer()
    setOpen(!open)
    setHover(false)
  }

  return { open, expanded: open || hover, setOpen, toggle, onPreviewOpen, onPreviewClose }
}
