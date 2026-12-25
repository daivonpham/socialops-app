import { IconImage, IconReel, Image } from '@/shared/ui'
import type { InstagramProductType } from '../api'

/** A post's picture in lists: 4:5 for feed posts, 9:16 for Reels and stories. */
export function InstagramThumbnail({
  url,
  productType,
}: {
  url?: string
  productType: InstagramProductType
}) {
  const size = productType === 'FEED' ? 'h-12 w-10' : 'h-14 w-8'
  return (
    <span className="flex h-14 w-10 shrink-0 items-center justify-center">
      <span
        className={`flex items-center justify-center overflow-hidden rounded-md bg-bg-surface-muted text-text-tertiary ${size}`}
      >
        {url ? (
          <Image
            src={url}
            alt=""
            preview={false}
            wrapperClassName="size-full"
            className="size-full object-cover"
          />
        ) : productType === 'REELS' ? (
          <IconReel aria-hidden />
        ) : (
          <IconImage aria-hidden />
        )}
      </span>
    </span>
  )
}
