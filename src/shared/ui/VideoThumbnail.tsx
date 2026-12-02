import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Modal } from './primitives'
import { IconPlaySolid } from './primitives/icons'

export type VideoThumbnailProps = {
  src: string
  /** The file name, read out for the tile and the player. */
  name: string
  /** Size and shape of the tile; it fills it with the first frame. */
  className?: string
}

/**
 * A video as its first frame with a play mark. Clicking it opens the video in a dialog with the
 * browser's full player: seek bar, play, volume, time and full screen.
 */
export function VideoThumbnail({ src, name, className }: VideoThumbnailProps) {
  const { t } = useTranslation('common')
  const [open, setOpen] = useState(false)
  return (
    <>
      <button
        type="button"
        title={name}
        aria-label={t('videoPreview.open', { name })}
        onClick={() => setOpen(true)}
        className={`relative block overflow-hidden bg-neutral-900 focus-visible:focus-ring ${className ?? ''}`}
      >
        <video
          src={`${src}#t=0.1`}
          muted
          playsInline
          preload="metadata"
          aria-hidden
          tabIndex={-1}
          className="pointer-events-none size-full object-cover"
        />
        <span className="absolute start-1/2 top-1/2 flex size-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-pill bg-neutral-950/45 text-text-inverse shadow-sm backdrop-blur-sm">
          <IconPlaySolid aria-hidden className="size-3 translate-x-[1px]" />
        </span>
      </button>
      <Modal
        open={open}
        title={null}
        footer={null}
        padding="none"
        width="fit-content"
        closable={false}
        blurBackdrop
        onClose={() => setOpen(false)}
      >
        {/* Mounted only while open, so closing stops it. The backdrop or Escape closes it. */}
        <video
          src={src}
          controls
          autoPlay
          playsInline
          aria-label={name}
          className="block max-h-[85vh] max-w-[90vw] rounded-2xl bg-neutral-950"
        />
      </Modal>
    </>
  )
}
