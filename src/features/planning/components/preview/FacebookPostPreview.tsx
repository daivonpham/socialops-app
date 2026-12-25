import { useCallback, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { FaRegComment } from 'react-icons/fa'
import { IoClose } from 'react-icons/io5'
import { TbShare3 } from 'react-icons/tb'
import { VscEllipsis } from 'react-icons/vsc'
import likeReactionUrl from '@/assets/reaction/like.svg'
import loveReactionUrl from '@/assets/reaction/tym.svg'
import {
  Avatar,
  IconDot,
  IconGlobe,
  IconHeart,
  IconImage,
  IconLike,
  IconPublic,
  IconPauseStory,
  IconPlaySolid,
  IconSpeakerHigh,
  IconSpeakerMuted,
  Image,
  ImagePreviewGroup,
  VideoPreview,
  type VideoPreviewHandle,
} from '@/shared/ui'
import type { PlanningPostType } from '../../api'
import type { PlanningAccount } from '../../model'
import type { ComposerMedia, PreviewViewport } from '../../model/composer'
import { CaptionClamp } from '../CaptionClamp'
import { usePreviewPlayback } from './previewPlayback'

/**
 * What a published post shows instead of the composer's sample: when it went out and its real
 * counts, already formatted. Left out while composing.
 */
export type FacebookPreviewFacts = {
  time?: string
  reactions?: string
  comments?: string
  shares?: string
}

const SAMPLE_FACTS = { reactions: '12.8K', comments: '846', shares: '1.2K' }

export function FacebookPostPreview({
  account,
  caption,
  media,
  viewport,
  postType,
  fluid = false,
  facts,
}: {
  account?: PlanningAccount
  caption: string
  media: ComposerMedia[]
  viewport: PreviewViewport
  postType: PlanningPostType
  fluid?: boolean
  facts?: FacebookPreviewFacts
}) {
  if (postType === 'facebook_reel' || postType === 'facebook_story') {
    return (
      <FacebookVerticalPreview
        account={account}
        caption={caption}
        media={media}
        viewport={viewport}
        story={postType === 'facebook_story'}
        fluid={fluid}
        facts={facts}
      />
    )
  }

  const imageMedia = media.filter((item) => item.type === 'image')
  const video = media.find((item) => item.type === 'video')
  return (
    <FeedPreview
      account={account}
      caption={caption}
      imageMedia={imageMedia}
      video={video}
      viewport={viewport}
      fluid={fluid}
      facts={facts}
    />
  )
}

function FeedPreview({
  account,
  caption,
  imageMedia,
  video,
  viewport,
  fluid,
  facts,
}: {
  account?: PlanningAccount
  caption: string
  imageMedia: ComposerMedia[]
  video?: ComposerMedia
  viewport: PreviewViewport
  fluid: boolean
  facts?: FacebookPreviewFacts
}) {
  const { t } = useTranslation('planning')
  const playback = usePreviewPlayback()
  const counts = { ...SAMPLE_FACTS, ...facts }

  return (
    <div
      className={`w-full shrink-0 overflow-hidden rounded-xl border border-border-subtle bg-bg-surface text-text-primary shadow-md transition-[max-width] duration-base ${fluid ? 'max-w-full' : viewport === 'mobile' ? 'max-w-[20rem]' : ''}`}
    >
      <FacebookIdentity account={account} compact={viewport === 'mobile'} time={facts?.time} />
      <div
        className={`text-text-primary ${viewport === 'mobile' ? 'px-3 pb-3 text-body-sm' : 'px-5 pb-4 text-body-md'}`}
      >
        <CaptionClamp
          caption={caption || t('samplePost.caption')}
          lines={4}
          renderText={renderCaption}
        />
      </div>
      {video ? (
        <div className="relative flex aspect-[6/5] items-center justify-center overflow-hidden bg-neutral-200">
          <VideoPreview
            key={video.id}
            ref={playback?.bind}
            src={video.url}
            className="h-full w-full object-contain"
            onPlayingChange={playback?.report}
          />
        </div>
      ) : imageMedia.length > 0 ? (
        <FacebookImageGrid images={imageMedia} />
      ) : (
        <EmptyMedia className="aspect-[6/5]" />
      )}
      <div
        className={`flex items-center justify-between border-t border-border-subtle bg-bg-surface text-text-secondary ${viewport === 'mobile' ? 'gap-2 px-3 py-3' : 'gap-4 px-5 py-3'}`}
      >
        <div className={`flex items-center ${viewport === 'mobile' ? 'gap-4' : 'gap-6'}`}>
          <EngagementMetric icon={<IconLike />} value={counts.reactions} />
          <EngagementMetric icon={<FaRegComment />} value={counts.comments} />
          <EngagementMetric icon={<TbShare3 />} value={counts.shares} />
        </div>
        <span
          className="flex shrink-0 items-center -space-x-1"
          aria-label="Like and love reactions"
        >
          <img
            src={likeReactionUrl}
            alt=""
            className="relative z-10 size-[18px] rounded-pill ring-2 ring-bg-surface"
          />
          <img
            src={loveReactionUrl}
            alt=""
            className="size-[18px] rounded-pill ring-2 ring-bg-surface"
          />
        </span>
      </div>
    </div>
  )
}

function FacebookVerticalPreview({
  account,
  caption,
  media,
  viewport,
  story,
  fluid,
  facts,
}: {
  account?: PlanningAccount
  caption: string
  media: ComposerMedia[]
  viewport: PreviewViewport
  story: boolean
  fluid: boolean
  facts?: FacebookPreviewFacts
}) {
  const counts = { reactions: '1.2K', comments: '84', shares: '26', ...facts }
  const { t } = useTranslation('planning')
  const primaryMedia = media[0]
  const pageName = account?.name ?? 'Facebook Page'
  const storyVideoRef = useRef<VideoPreviewHandle | null>(null)
  const playback = usePreviewPlayback()
  const bindPlayback = playback?.bind
  // Stable, or React would detach and reattach the player on every render and stop playback.
  const bindVideo = useCallback(
    (handle: VideoPreviewHandle | null) => {
      storyVideoRef.current = handle
      bindPlayback?.(handle)
    },
    [bindPlayback],
  )
  const [storyPlaying, setStoryPlaying] = useState(false)
  const [storyMuted, setStoryMuted] = useState(false)
  const storyHasVideo = story && primaryMedia?.type === 'video'
  return (
    <div
      className={`relative aspect-[9/16] w-full shrink-0 overflow-hidden rounded-xl bg-neutral-950 text-text-inverse shadow-md transition-[max-width] duration-base ${fluid ? 'max-w-full' : viewport === 'mobile' ? 'max-w-[18rem]' : 'max-w-[24rem]'}`}
    >
      {primaryMedia?.type === 'video' ? (
        <VideoPreview
          key={`${story ? 'story' : 'reel'}-${primaryMedia.id}`}
          ref={bindVideo}
          src={primaryMedia.url}
          className="h-full w-full object-contain"
          progressPosition={story ? 'top' : 'bottom'}
          onPlayingChange={(playing) => {
            if (story) setStoryPlaying(playing)
            playback?.report(playing)
          }}
        />
      ) : primaryMedia ? (
        <PreviewImage media={primaryMedia} />
      ) : (
        <EmptyMedia className="h-full text-neutral-400" dark />
      )}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-neutral-950/80 via-transparent to-neutral-950/50" />
      {story && !storyHasVideo ? (
        <div className="pointer-events-none absolute left-3 right-3 top-3 h-1 rounded-pill bg-bg-surface/80" />
      ) : null}
      {story ? (
        <>
          <div className="pointer-events-none absolute left-3 right-3 top-8 z-header flex items-center gap-2">
            <Avatar name={pageName} src={account?.avatarUrl} size="sm" />
            <strong className="min-w-0 truncate text-label-sm">{pageName}</strong>
            <span className="flex shrink-0 items-center gap-1 text-caption text-neutral-100">
              {facts?.time ?? t('composer.preview.storyTime')}
              <IconGlobe aria-hidden />
            </span>
            <span className="ms-auto flex shrink-0 items-center gap-1">
              {storyHasVideo ? (
                <>
                  <button
                    type="button"
                    className="pointer-events-auto flex size-8 items-center justify-center rounded-pill focus-visible:focus-ring"
                    aria-label={t(storyMuted ? 'composer.preview.unmute' : 'composer.preview.mute')}
                    onClick={() => setStoryMuted(storyVideoRef.current?.toggleMuted() ?? false)}
                  >
                    {storyMuted ? (
                      <IconSpeakerMuted aria-hidden className="size-4" />
                    ) : (
                      <IconSpeakerHigh aria-hidden className="size-4" />
                    )}
                  </button>
                  <button
                    type="button"
                    className="pointer-events-auto flex size-8 items-center justify-center rounded-pill focus-visible:focus-ring"
                    aria-label={t(
                      storyPlaying ? 'composer.preview.pause' : 'composer.preview.play',
                    )}
                    onClick={() => storyVideoRef.current?.togglePlayback()}
                  >
                    {storyPlaying ? (
                      <IconPauseStory aria-hidden className="size-4" />
                    ) : (
                      <IconPlaySolid aria-hidden className="size-4" />
                    )}
                  </button>
                </>
              ) : null}
              <VscEllipsis aria-hidden className="text-icon-md" />
            </span>
          </div>
        </>
      ) : (
        <>
          <div className="pointer-events-none absolute bottom-8 left-4 right-16 grid min-w-0 gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <Avatar name={pageName} src={account?.avatarUrl} size="sm" />
              <strong className="min-w-0 truncate text-label-md">{pageName}</strong>
              <span className="flex shrink-0 items-center gap-0.5 text-caption text-neutral-100">
                <IconPublic aria-hidden className="size-4" />
                <IconDot aria-hidden className="size-4" />
                {t('composer.preview.following')}
              </span>
            </div>
            <div className="min-w-0 text-body-sm">
              <CaptionClamp caption={caption || t('samplePost.caption')} inverse />
            </div>
          </div>
          <div className="pointer-events-none absolute bottom-8 right-3 grid gap-4 text-center text-label-md">
            <PreviewAction icon={<IconHeart />} value={counts.reactions} />
            <PreviewAction icon={<FaRegComment />} value={counts.comments} />
            <PreviewAction icon={<TbShare3 />} value={counts.shares} />
          </div>
        </>
      )}
    </div>
  )
}

function FacebookImageGrid({ images }: { images: ComposerMedia[] }) {
  return (
    <ImagePreviewGroup items={images.map((item) => item.url)}>
      <FacebookImageLayout images={images} />
    </ImagePreviewGroup>
  )
}

function FacebookImageLayout({ images }: { images: ComposerMedia[] }) {
  const [first, ...rest] = images
  if (!first) return null

  if (images.length === 1) {
    return (
      <div className="flex aspect-[6/5] justify-center overflow-hidden bg-neutral-200">
        <PreviewImage media={first} fit="contain" />
      </div>
    )
  }

  if (images.length === 2) {
    return (
      <div className="grid aspect-square grid-rows-2 gap-px overflow-hidden bg-neutral-200">
        {images.map((item) => (
          <PreviewImage key={item.id} media={item} />
        ))}
      </div>
    )
  }

  if (images.length === 3) {
    return (
      <div className="flex aspect-square flex-col gap-px overflow-hidden bg-neutral-200">
        <div className="min-h-0 flex-[2]">
          <PreviewImage media={first} />
        </div>
        <div className="grid min-h-0 flex-1 grid-cols-2 gap-px">
          {rest.map((item) => (
            <PreviewImage key={item.id} media={item} />
          ))}
        </div>
      </div>
    )
  }

  const visible = images.slice(0, 4)
  const hiddenCount = images.length - visible.length

  return (
    <div className="grid aspect-square grid-cols-2 grid-rows-2 gap-px overflow-hidden bg-neutral-200">
      {visible.map((item, index) => (
        <div key={item.id} className="relative min-h-0">
          <PreviewImage media={item} />
          {hiddenCount > 0 && index === visible.length - 1 ? (
            <span className="pointer-events-none absolute inset-0 flex items-center justify-center bg-neutral-950/50 text-heading-2 text-text-inverse">
              +{hiddenCount}
            </span>
          ) : null}
        </div>
      ))}
    </div>
  )
}

function PreviewImage({
  media,
  fit = 'cover',
}: {
  media: ComposerMedia
  fit?: 'cover' | 'contain'
}) {
  return (
    <Image
      src={media.url}
      alt={media.name}
      className={`h-full w-full ${fit === 'contain' ? 'object-contain' : 'object-cover'}`}
      wrapperClassName="block h-full min-h-0 w-full"
      preview={{ mask: false }}
    />
  )
}

function FacebookIdentity({
  account,
  compact = false,
  time,
}: {
  account?: PlanningAccount
  compact?: boolean
  /** When the post went out; "Just now" while composing. */
  time?: string
}) {
  const { t } = useTranslation('planning')
  return (
    <div className={`flex items-start ${compact ? 'gap-3 p-3' : 'gap-3 p-5 pb-4'}`}>
      <span className="flex shrink-0 rounded-pill ring-2 ring-platform-facebook ring-offset-2 ring-offset-bg-surface">
        <Avatar
          name={account?.name ?? 'Facebook Page'}
          src={account?.avatarUrl}
          size={compact ? 'sm' : 'md'}
        />
      </span>
      <div className="min-w-0 flex-1">
        <p
          className={`truncate font-semibold text-text-primary ${compact ? 'text-body-sm' : 'text-body-md'}`}
        >
          {account?.name ?? 'Facebook Page'}
        </p>
        <p className="mt-1 flex items-center gap-1 text-caption text-text-secondary">
          {time ?? t('samplePost.justNow')} <span>·</span> <IconGlobe aria-hidden />
        </p>
      </div>
      <span
        className={`flex shrink-0 items-center text-text-secondary ${compact ? 'gap-3' : 'gap-5'}`}
      >
        <VscEllipsis aria-hidden className={compact ? 'text-icon-sm' : 'text-icon-md'} />
        <IoClose aria-hidden className={compact ? 'text-icon-md' : 'text-icon-lg'} />
      </span>
    </div>
  )
}

function EngagementMetric({ icon, value }: { icon: ReactNode; value: string }) {
  return (
    <span className="flex items-center gap-2 text-body-sm">
      <span aria-hidden className="text-icon-md">
        {icon}
      </span>
      <span>{value}</span>
    </span>
  )
}

function PreviewAction({ icon, value }: { icon: ReactNode; value: string }) {
  return (
    <span>
      <span aria-hidden className="flex justify-center text-icon-sm">
        {icon}
      </span>
      <small className="block text-caption">{value}</small>
    </span>
  )
}

function EmptyMedia({ className, dark = false }: { className: string; dark?: boolean }) {
  const { t } = useTranslation('planning')
  return (
    <div
      className={`flex flex-col items-center justify-center gap-3 text-body-sm ${dark ? 'bg-neutral-950 text-neutral-500' : 'bg-bg-surface-subtle text-text-tertiary'} ${className}`}
    >
      <span
        className={`flex size-11 items-center justify-center rounded-pill text-icon-md ${dark ? 'bg-neutral-900 text-neutral-400' : 'bg-bg-surface shadow-xs'}`}
      >
        <IconImage aria-hidden />
      </span>
      <span>{t('samplePost.media')}</span>
    </div>
  )
}

function renderCaption(caption: string): ReactNode[] {
  return caption.split(/(#[\p{L}\p{N}_]+)/gu).map((part, index) =>
    part.startsWith('#') ? (
      <span key={`${part}-${index}`} className="font-medium text-info-400">
        {part}
      </span>
    ) : (
      part
    ),
  )
}
