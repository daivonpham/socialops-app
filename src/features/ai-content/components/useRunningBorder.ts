import { useEffect, type RefObject } from 'react'

const LAP_MS = 4000
const SAMPLES = 96

/**
 * Keyframes for the conic angle that move the light along the border at an even speed. Turning
 * the angle evenly would race along the long sides of a wide button and crawl at the short
 * ends, so each step of the lap gets the angle of the point an even distance along the edge.
 */
function evenLapKeyframes(width: number, height: number): Keyframe[] {
  const perimeter = 2 * (width + height)
  // Clockwise from the top middle, as the conic gradient counts its angle.
  const pointAt = (distance: number): [number, number] => {
    let d = (distance + width / 2) % perimeter
    if (d < width) return [d - width / 2, -height / 2]
    d -= width
    if (d < height) return [width / 2, d - height / 2]
    d -= height
    if (d < width) return [width / 2 - d, height / 2]
    d -= width
    return [-width / 2, height / 2 - d]
  }
  let previous = 0
  return Array.from({ length: SAMPLES + 1 }, (_, index) => {
    const [x, y] = pointAt((index / SAMPLES) * perimeter)
    let angle = (Math.atan2(x, -y) * 180) / Math.PI
    // Keep it climbing past 360 so the lap never spins back.
    while (angle < previous - 1e-6) angle += 360
    previous = angle
    return { offset: index / SAMPLES, '--app-ai-border-angle': `${angle}deg` }
  })
}

/** Runs the border light round `ref` while it is shown, re-paced when it changes size. */
export function useRunningBorder(ref: RefObject<HTMLElement | null>, shown: boolean) {
  useEffect(() => {
    const element = ref.current
    // Older browsers and the test DOM lack these: the border then just stays still.
    if (!element || typeof ResizeObserver === 'undefined' || !element.animate) return
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    let animation: Animation | undefined
    const run = () => {
      const { width, height } = element.getBoundingClientRect()
      if (!width || !height) return
      const time = animation?.currentTime ?? 0
      animation?.cancel()
      animation = element.animate(evenLapKeyframes(width, height), {
        duration: LAP_MS,
        iterations: Infinity,
      })
      animation.currentTime = time
    }
    const observer = new ResizeObserver(run)
    observer.observe(element)
    return () => {
      observer.disconnect()
      animation?.cancel()
    }
  }, [ref, shown])
}
