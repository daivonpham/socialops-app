import type { ReactNode } from 'react'

export type TourPlacement =
  'top' | 'bottom' | 'left' | 'right' | 'bottomLeft' | 'bottomRight' | 'rightTop' | 'leftTop'

export type TourStep = {
  /**
   * The element the step points at, left lit while the rest dims. A step without one is a centred card
   * with a large icon, for an opening or closing step.
   */
  target?: () => HTMLElement | null
  /** Shown in a tinted badge beside the title. */
  icon?: ReactNode
  title: ReactNode
  description: ReactNode
  placement?: TourPlacement
}

/** Platform-owned guided tour API — implemented by the active adapter. */
export type TourProps = {
  open: boolean
  steps: TourStep[]
  current: number
  onChange: (current: number) => void
  /** Closed early, from the close button, Escape or `skipLabel`. */
  onClose: () => void
  /** The last step's button was pressed. */
  onFinish: () => void
  /** Shown as a quiet button beside Back/Next on every step but the last; closes the tour. */
  skipLabel?: ReactNode
  /** A small line above a pointing step's title, such as "Step 2 of 9". */
  stepLabel?: (current: number, total: number) => ReactNode
  /** The last step's button, in place of the kit's "Finish". */
  finishLabel?: ReactNode
}

export { Tour } from '@/shared/components/ant/Tour'
