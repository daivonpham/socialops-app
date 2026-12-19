import type { Ref } from 'react'

export type QrCodeHandle = {
  /** The code as a PNG with white around it, to open in another app. */
  toFile: (name: string) => Promise<File>
}
export type QrCodeProps = {
  value: string
  /** Square side in pixels. */
  size?: number
  'aria-label': string
  ref?: Ref<QrCodeHandle>
}

export { QrCode } from '@/shared/components/ant/QrCode'
