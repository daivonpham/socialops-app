import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import {
  FaChevronLeft,
  FaChevronRight,
  FaEllipsis,
  FaRegBookmark,
  FaRegComment,
  FaRegHeart,
  FaRegPaperPlane,
} from 'react-icons/fa6'
import { Avatar, IconImage, VideoPreview } from '@/shared/ui'
import type { PlanningPostType } from '../../api'
import type { PlanningAccount } from '../../model'
import type { ComposerMedia, PreviewViewport } from '../../model/composer'
import { CaptionClamp } from '../CaptionClamp'
import { usePreviewPlayback } from './previewPlayback'

/** Counts of a published post, already formatted; left out while composing. */
export type InstagramPreviewFacts = {
  time?: string
  likes?: string
  comments?: string
  saves?: string
  shares?: string
}

/** The frames Instagram shows a feed post in: 4:5 portrait to 1.91:1 landscape. */
const FEED_RATIO = { min: 4 / 5, max: 1.91 } as const
const clampRatio = (ratio: number) => Math.min(FEED_RATIO.max, Math.max(FEED_RATIO.min, ratio))

/**
 * The post as Instagram shows it: a feed post with a swipeable carousel, every item cropped to the
 * frame of the first one, or a full-screen Reel or Story. Instagram's own interface text stays in
 * English, as in the other previews.
 */
export function InstagramPostPreview({
  account,
  caption,
  media,
  viewport,
  postType,
  fluid = false,
  handle: username,
  coverUrl,
  aiLabel = false,
  facts,
}: {
  account?: PlanningAccount
  caption: string
  media: ComposerMedia[]
  viewport: PreviewViewport
  postType: PlanningPostType
  fluid?: boolean
  /** The account's @username; Instagram shows it, not the display name. */
  handle?: string
  /** A Reel's chosen cover, shown until the video plays. */
  coverUrl?: string
  /** Instagram labels the post "AI info". */
  aiLabel?: boolean
  facts?: InstagramPreviewFacts
}) {
  const { t } = useTranslation('planning')
  const handle = username ?? account?.name ?? 'instagram_account'
  if (postType === 'instagram_reel' || postType === 'instagram_story')
    return (
      <VerticalPreview
        account={account}
        handle={handle}
        caption={caption}
        media={media[0]}
        story={postType === 'instagram_story'}
        coverUrl={coverUrl}
        aiLabel={aiLabel}
        facts={facts}
        className={fluid ? 'max-w-full' : viewport === 'mobile' ? 'max-w-[18rem]' : 'max-w-[24rem]'}
      />
    )

  return (
    <article
      className={`w-full shrink-0 overflow-hidden rounded-xl border border-border-subtle bg-bg-surface text-text-primary shadow-md transition-[max-width] duration-base ${fluid ? 'max-w-full' : viewport === 'mobile' ? 'max-w-[20rem]' : 'max-w-[28rem]'}`}
    >
      <header className="flex items-center gap-3 p-3">
        <span className="flex shrink-0 rounded-pill ring-2 ring-platform-instagram ring-offset-2 ring-offset-bg-surface">
          <Avatar name={handle} src={account?.avatarUrl} size="sm" />
        </span>
        <span className="grid min-w-0 flex-1">
          <strong className="truncate text-label-md">{handle}</strong>
          {aiLabel ? <span className="text-caption text-text-tertiary">AI info</span> : null}
        </span>
        <FaEllipsis aria-hidden className="shrink-0 text-text-secondary" />
      </header>
      <Carousel key={media[0]?.id ?? 'empty'} media={media} />
      <div className="grid gap-2 p-3">
        <div className="flex items-center gap-4 text-icon-md">
          <Count icon={<FaRegHeart />} value={facts?.likes} />
          <Count icon={<FaRegComment />} value={facts?.comments} />
          <Count icon={<FaRegPaperPlane />} value={facts?.shares} />
          <span className="ms-auto">
            <Count icon={<FaRegBookmark />} value={facts?.saves} />
          </span>
        </div>
        <div className="text-body-sm">
          <strong className="me-1 text-label-md">{handle}</strong>
          <CaptionClamp
            caption={caption || (facts ? '' : t('samplePost.caption'))}
            lines={4}
            renderText={renderCaption}
          />
        </div>
        <span className="text-caption text-text-tertiary">
          {facts?.time ?? t('samplePost.justNow')}
        </span>
      </div>
    </article>
  )
}

function Carousel({ media }: { media: ComposerMedia[] }) {
  const { t } = useTranslation('planning')
  const playback = usePreviewPlayback()
  const [index, setIndex] = useState(0)
  // Until the first photo is measured, and for a video, the frame is square.
  const [ratio, setRatio] = useState(1)
  const current = Math.min(index, Math.max(media.length - 1, 0))
  if (!media.length) return <EmptyMedia className="aspect-square" />

  return (
    <div className="relative overflow-hidden bg-neutral-200" style={{ aspectRatio: ratio }}>
      <div
        className="flex h-full transition-transform duration-base"
        style={{ transform: `translateX(-${current * 100}%)` }}
      >
        {media.map((item, position) => (
          <div key={item.id} className="h-full w-full shrink-0">
            {item.type === 'video' ? (
              position === current ? (
                <VideoPreview
                  ref={playback?.bind}
                  src={item.url}
                  poster={item.posterUrl}
                  className="h-full w-full object-cover"
                  onPlayingChange={playback?.report}
                />
              ) : null
            ) : (
              <img
                src={item.url}
                alt={item.name}
                draggable={false}
                className="h-full w-full object-cover"
                onLoad={({ currentTarget: image }) => {
                  if (position === 0 && image.naturalHeight)
                    setRatio(clampRatio(image.naturalWidth / image.naturalHeight))
                }}
              />
            )}
          </div>
        ))}
      </div>
      {media.length > 1 ? (
        <>
          <span className="pointer-events-none absolute right-3 top-3 rounded-pill bg-neutral-900/60 px-2 py-[2px] text-caption tabular-nums text-text-inverse">
            {current + 1}/{media.length}
          </span>
          {current > 0 ? (
            <Arrow side="left" label={t('samplePost.previous')} onClick={() => setIndex(current - 1)} />
          ) : null}
          {current < media.length - 1 ? (
            <Arrow side="right" label={t('samplePost.next')} onClick={() => setIndex(current + 1)} />
          ) : null}
          <span className="pointer-events-none absolute inset-x-0 bottom-2 flex justify-center gap-1">
            {media.map((item, dot) => (
              <span
                key={item.id}
                className={`size-[6px] rounded-full ${dot === current ? 'bg-neutral-0' : 'bg-neutral-0/50'}`}
              />
            ))}
          </span>
        </>
      ) : null}
    </div>
  )
}

function Arrow({
  side,
  label,
  onClick,
}: {
  side: 'left' | 'right'
  label: string
  onClick: () => void
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className={`absolute top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-full bg-neutral-0/80 text-caption text-neutral-900 focus-visible:focus-ring ${side === 'left' ? 'left-2' : 'right-2'}`}
    >
      {side === 'left' ? <FaChevronLeft aria-hidden /> : <FaChevronRight aria-hidden />}
    </button>
  )
}

function VerticalPreview({
  account,
  handle,
  caption,
  media,
  story,
  coverUrl,
  aiLabel,
  facts,
  className,
}: {
  account?: PlanningAccount
  handle: string
  caption: string
  media?: ComposerMedia
  story: boolean
  coverUrl?: string
  aiLabel: boolean
  facts?: InstagramPreviewFacts
  className: string
}) {
  const { t } = useTranslation('planning')
  const playback = usePreviewPlayback()
  return (
    <div
      className={`relative aspect-[9/16] w-full shrink-0 overflow-hidden rounded-xl bg-neutral-950 text-text-inverse shadow-md transition-[max-width] duration-base ${className}`}
    >
      {media?.type === 'video' ? (
        <VideoPreview
          key={media.id}
          ref={playback?.bind}
          src={media.url}
          className="h-full w-full object-contain"
          progressPosition={story ? 'top' : 'bottom'}
          poster={coverUrl ?? media.posterUrl}
          onPlayingChange={playback?.report}
        />
      ) : media ? (
        <img src={media.url} alt={media.name} className="h-full w-full object-contain" />
      ) : (
        <EmptyMedia className="h-full" dark />
      )}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-neutral-950/70 via-transparent to-neutral-950/40" />
      {story ? (
        <div className="pointer-events-none absolute inset-x-3 top-3 grid gap-3">
          {media?.type === 'video' ? null : (
            <span className="h-[2px] rounded-pill bg-neutral-0/80" />
          )}
          <span className="flex min-w-0 items-center gap-2">
            <Avatar name={handle} src={account?.avatarUrl} size="sm" />
            <strong className="truncate text-label-md">{handle}</strong>
            <span className="shrink-0 text-caption text-neutral-200">
              {facts?.time ?? t('samplePost.justNow')}
            </span>
          </span>
          {aiLabel ? <span className="text-caption">AI info</span> : null}
        </div>
      ) : (
        <>
          <div className="absolute bottom-8 left-3 right-16 grid min-w-0 gap-2">
            <span className="flex min-w-0 items-center gap-2">
              <Avatar name={handle} src={account?.avatarUrl} size="sm" />
              <strong className="truncate text-label-md">{handle}</strong>
              <span className="shrink-0 rounded-md border border-neutral-0/80 px-2 py-[2px] text-caption">
                Follow
              </span>
            </span>
            {aiLabel ? <span className="text-caption">AI info</span> : null}
            <div className="min-w-0 text-body-sm">
              <CaptionClamp caption={caption || (facts ? '' : t('samplePost.caption'))} inverse />
            </div>
          </div>
          <div className="pointer-events-none absolute bottom-8 right-3 grid justify-items-center gap-4 text-icon-md">
            <Count icon={<FaRegHeart />} value={facts?.likes} stacked />
            <Count icon={<FaRegComment />} value={facts?.comments} stacked />
            <Count icon={<FaRegPaperPlane />} value={facts?.shares} stacked />
            <Count icon={<FaRegBookmark />} value={facts?.saves} stacked />
          </div>
        </>
      )}
    </div>
  )
}

function Count({
  icon,
  value,
  stacked = false,
}: {
  icon: ReactNode
  value?: string
  stacked?: boolean
}) {
  return (
    <span className={`inline-flex items-center gap-1 ${stacked ? 'flex-col' : ''}`}>
      <span aria-hidden>{icon}</span>
      {value ? <span className="text-label-sm tabular-nums">{value}</span> : null}
    </span>
  )
}

function EmptyMedia({ className, dark = false }: { className: string; dark?: boolean }) {
  const { t } = useTranslation('planning')
  return (
    <div
      className={`flex flex-col items-center justify-center gap-3 text-body-sm ${dark ? 'text-neutral-400' : 'bg-bg-surface-subtle text-text-tertiary'} ${className}`}
    >
      <IconImage aria-hidden className="text-icon-lg" />
      <span>{t('samplePost.media')}</span>
    </div>
  )
}

/** Hashtags and mentions stand out, as Instagram links them. */
function renderCaption(caption: string): ReactNode[] {
  return caption.split(/([#@][\p{L}\p{N}_.]+)/gu).map((part, index) =>
    /^[#@]/.test(part) ? (
      <span key={`${part}-${index}`} className="text-info-700">
        {part}
      </span>
    ) : (
      part
    ),
  )
}
