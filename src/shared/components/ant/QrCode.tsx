import { QRCode } from 'antd'
import { useImperativeHandle, useRef } from 'react'
import type { QrCodeProps } from '@/shared/ui/primitives/QrCode'

/** White around the saved picture; readers need it to find the code. */
const MARGIN = 0.1

/** Drawn in the browser, so the value never reaches a third-party QR service. */
export function QrCode({ value, size = 240, 'aria-label': ariaLabel, ref }: QrCodeProps) {
  const box = useRef<HTMLDivElement>(null)
  useImperativeHandle(ref, () => ({
    toFile: (name) =>
      new Promise((resolve, reject) => {
        const source = box.current?.querySelector('canvas')
        const canvas = document.createElement('canvas')
        const context = canvas.getContext('2d')
        if (!source || !context) return reject(new Error('No QR code to save'))
        const margin = Math.round(source.width * MARGIN)
        canvas.width = source.width + margin * 2
        canvas.height = source.height + margin * 2
        context.fillStyle = 'white'
        context.fillRect(0, 0, canvas.width, canvas.height)
        context.drawImage(source, margin, margin)
        canvas.toBlob(
          (blob) =>
            blob
              ? resolve(new File([blob], name, { type: 'image/png' }))
              : reject(new Error('The QR code could not be saved')),
          'image/png',
        )
      }),
  }))
  return (
    <div ref={box} role="img" aria-label={ariaLabel}>
      <QRCode
        value={value}
        size={size}
        type="canvas"
        errorLevel="M"
        bordered={false}
        color="black"
        bgColor="white"
      />
    </div>
  )
}
