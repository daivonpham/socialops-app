import {
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from 'react'
import { useTranslation } from 'react-i18next'
import { FaComment, FaImages, FaLink } from 'react-icons/fa6'
import { SocialAccountLabel } from '@/features/social-accounts'
import {
  Alert,
  Button,
  FileUploadCard,
  SortableGrid,
  IconChevronDown,
  IconComment,
  IconImage,
  IconMobile,
  IconPenLine,
  IconPost,
  IconReel,
  IconSettings,
  IconVideo,
  Input,
  MediaDropzone,
  Popover,
  Tabs,
  Textarea,
  type TextareaProps,
} from '@/shared/ui'
import {
  INSTAGRAM_LIMITS,
  hasCaptionLink,
  hasComposerFirstComment,
  takesFirstComment,
  instagramCaptionCounts,
  instagramVideoBytes,
  isComposerCaptionMissing,
  isReelPost,
  isStoryPost,
  setComposerCaptionMode,
  supportsCaptionPerAccount,
  usesCaptionPerAccount,
  type ComposerMedia,
  type PlanningAccount,
  type PlanningComposerDraft,
  TIKTOK_LIMITS,
} from '../../model'
import type { InstagramPostType } from '../../api'
import { HashtagTextarea, HashtagTouchingNote } from './HashtagTextarea'
import { InstagramFileNotice } from './InstagramFileNotice'
import { InstagramPostSettings } from './InstagramPostSettings'
import { PlanningAccountMultiSelect } from './PlanningAccountMultiSelect'
import { TikTokPostSettings } from './TikTokPostSettings'
import { ReelCoverField } from './ReelCoverPicker'
import type { InstagramCheck } from './useInstagramCheck'
import { clearVideoFrames, forgetVideoFrames, prepareVideoFrames } from './videoFrames'
import { usePreviewPlayback } from '../preview/previewPlayback'

export type MediaUploadState =
  { status: 'uploading'; percent: number } | { status: 'uploaded' } | { status: 'failed' }

export function PlanningPostEditor({
  draft,
  accounts,
  setDraft,
  publishedMode = false,
  showCaptionErrors = false,
  mediaUploads = {},
  onRetryUpload,
  onMediaAdded,
  onTikTokBlockedChange,
  instagramCheck,
}: {
  draft: PlanningComposerDraft
  accounts: PlanningAccount[]
  setDraft: Dispatch<SetStateAction<PlanningComposerDraft>>
  publishedMode?: boolean
  /** Set once the user tried to post: only then a missing caption is flagged. */
  showCaptionErrors?: boolean
  mediaUploads?: Record<string, MediaUploadState>
  /** Sends the files that failed again. */
  onRetryUpload?: () => void
  /** Picked files, to be stored right away. */
  onMediaAdded?: (media: ComposerMedia[]) => void
  /** TikTok cannot take the post right now; see `TikTokPostSettings`. */
  onTikTokBlockedChange?: (blocked: boolean) => void
  /** What Instagram would refuse or change in the post; see `useInstagramCheck`. */
  instagramCheck?: InstagramCheck
}) {
  const { t } = useTranslation('planning')
  const fileInputRef = useRef<HTMLInputElement>(null)
  const previewUrls = useRef(new Set<string>())
  // Each post type keeps its own media: switching tabs starts clean, switching back restores it.
  const mediaByPostType = useRef<
    Partial<Record<PlanningComposerDraft['postType'], PlanningComposerDraft['media']>>
  >({})
  const [captionFocused, setCaptionFocused] = useState(false)
  const [mediaPopoverOpen, setMediaPopoverOpen] = useState(false)
  const [rejectedFiles, setRejectedFiles] = useState(0)
  const captionLimit =
    draft.postType === 'tiktok_photo' ? TIKTOK_LIMITS.photoDescription : TIKTOK_LIMITS.videoCaption
  const selectedAccounts = accounts.filter((account) => draft.targetIds.includes(account.id))
  const perAccountCaption = usesCaptionPerAccount(draft)
  const published = publishedMode
  const sharedCaptionMissing =
    showCaptionErrors && !perAccountCaption && isComposerCaptionMissing(draft)
  // A first comment can be added on Facebook and Instagram posts and Reels, before the post goes out.
  const commentable = !published && takesFirstComment(draft)
  const commentLimit = draft.platform === 'instagram' ? INSTAGRAM_LIMITS.caption : 8000
  const hasFirstComment = hasComposerFirstComment(draft)
  // Closed until asked for, unless the post already has one.
  const [commentOpen, setCommentOpen] = useState(hasFirstComment)
  const showComment = commentable && commentOpen
  const playback = usePreviewPlayback()
  // A Reel's video sits beside its cover, in one row.
  const reelCover =
    isReelPost(draft.postType) && draft.media[0]?.type === 'video' ? draft.media[0] : null

  const instagram = draft.platform === 'instagram'
  const tiktok = draft.platform === 'tiktok'
  const videoTooLarge = (file: File) =>
    instagram &&
    file.type.startsWith('video/') &&
    file.size > instagramVideoBytes(draft.postType as InstagramPostType)
  const singleInstagramVideo =
    draft.postType === 'instagram_feed' &&
    draft.media.length === 1 &&
    draft.media[0]?.type === 'video'

  useEffect(() => {
    const urls = previewUrls.current
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url))
      clearVideoFrames()
    }
  }, [])

  const addMedia = (files: FileList | File[] | null) => {
    if (!files) return
    const allowedTypes: readonly string[] =
      isStoryPost(draft.postType) || draft.postType === 'instagram_feed'
        ? ['image/jpeg', 'image/png', 'image/webp', 'video/mp4']
        : draft.postType === 'tiktok_video'
          ? TIKTOK_LIMITS.videoTypes
          : draft.postType === 'tiktok_photo'
            ? TIKTOK_LIMITS.photoTypes
            : isReelPost(draft.postType)
              ? ['video/mp4']
              : ['image/jpeg', 'image/png', 'image/webp']
    const singleMedia = isStoryPost(draft.postType) || allowedTypes[0]!.startsWith('video/')
    const maxMedia = draft.postType === 'tiktok_photo' ? TIKTOK_LIMITS.photos : 10
    const slots = singleMedia ? 1 : maxMedia - draft.media.length
    const picked = [...files]
    // TikTok photos are JPEG, PNG or WebP up to 20 MB: say so instead of dropping files silently.
    setRejectedFiles(
      picked.filter(
        (file) =>
          !allowedTypes.includes(file.type) ||
          videoTooLarge(file) ||
          (draft.postType === 'tiktok_photo' && file.size > TIKTOK_LIMITS.photoBytes),
      ).length,
    )
    const media = picked
      .filter(
        (file) =>
          allowedTypes.includes(file.type) &&
          !videoTooLarge(file) &&
          !(draft.postType === 'tiktok_photo' && file.size > TIKTOK_LIMITS.photoBytes),
      )
      .slice(0, Math.max(slots, 0))
      .map((file) => ({
        id: crypto.randomUUID(),
        name: file.name,
        type: file.type.startsWith('video/') ? ('video' as const) : ('image' as const),
        url: URL.createObjectURL(file),
        file,
        size: file.size,
      }))
    if (!media.length) return
    media.forEach((item) => {
      previewUrls.current.add(item.url)
      // The cover picker's strip of frames is read now, from the file, while it uploads.
      if (item.type === 'video') prepareVideoFrames(item.id, item.url)
    })
    if (singleMedia) {
      draft.media.forEach((item) => {
        forgetVideoFrames(item.id)
        if (!item.file) return
        URL.revokeObjectURL(item.url)
        previewUrls.current.delete(item.url)
      })
    }
    setDraft((current) => ({
      ...current,
      media: singleMedia ? media : [...current.media, ...media].slice(0, maxMedia),
    }))
    onMediaAdded?.(media)
  }

  /** Under the caption: files and the like, a TikTok post's hashtags, and how long it is. */
  const captionBar = (hashtags: ReactNode) => (
    <div className="flex items-center gap-1 border-t border-border-subtle px-2 py-1">
      {!published ? (
        <>
          <input
            ref={fileInputRef}
            type="file"
            hidden
            multiple={
              draft.postType === 'facebook_feed' ||
              draft.postType === 'instagram_feed' ||
              draft.postType === 'tiktok_photo'
            }
            accept={
              draft.postType === 'tiktok_photo'
                ? TIKTOK_LIMITS.photoTypes.join(',')
                : draft.postType === 'tiktok_video'
                  ? TIKTOK_LIMITS.videoTypes.join(',')
                  : draft.postType === 'instagram_feed'
                    ? 'image/jpeg,image/png,image/webp,video/mp4'
                    : draft.postType.includes('video') || draft.postType.includes('reel')
                      ? 'video/*'
                      : 'image/*'
            }
            onChange={(event) => {
              addMedia(event.target.files)
              if (event.target.files?.length) setMediaPopoverOpen(false)
              event.target.value = ''
            }}
          />
          <Popover
            placement="bottomLeft"
            open={mediaPopoverOpen}
            onOpenChange={setMediaPopoverOpen}
            content={
              <div className="grid w-56 gap-2 p-3">
                <p className="text-label-sm text-text-primary">{t('composer.media.add')}</p>
                <p className="text-caption text-text-tertiary">{t('composer.media.hint')}</p>
                <Button variant="primary" onClick={() => fileInputRef.current?.click()}>
                  {t('composer.media.chooseFiles')}
                </Button>
              </div>
            }
          >
            <Button
              variant="ghost"
              size="sm"
              icon={<FaImages aria-hidden className="text-icon-md" />}
              aria-label={t('composer.media.add')}
            />
          </Popover>
          {draft.platform === 'facebook' && draft.postType === 'facebook_feed' ? (
            <Popover
              placement="bottomLeft"
              content={
                <div className="w-72 p-3">
                  <Input
                    label={t('composer.content.link')}
                    value={draft.link}
                    placeholder="https://"
                    onChange={(event) =>
                      setDraft((current) => ({ ...current, link: event.target.value }))
                    }
                  />
                </div>
              }
            >
              <Button
                variant="ghost"
                size="sm"
                icon={<FaLink aria-hidden className="text-icon-md" />}
                aria-label={t('composer.content.link')}
              />
            </Popover>
          ) : null}
          {commentable ? (
            <span className="relative inline-flex">
              <Button
                variant="ghost"
                size="sm"
                icon={<FaComment aria-hidden className="text-icon-md" />}
                aria-label={t('composer.firstComment.toggle')}
                aria-expanded={commentOpen}
                onClick={() => setCommentOpen((open) => !open)}
              />
              {hasFirstComment ? (
                <span
                  aria-hidden
                  className="pointer-events-none absolute end-1 top-1 size-2 rounded-full bg-success-500 ring-2 ring-bg-surface"
                />
              ) : null}
            </span>
          ) : null}
        </>
      ) : null}
      {hashtags ?? <span className="flex-1" />}
      {perAccountCaption ? null : (
        <CaptionCounter
          caption={draft.caption}
          limit={captionLimit}
          instagram={instagram}
          className={tiktok ? 'shrink-0 px-2' : 'px-2'}
        />
      )}
    </div>
  )

  return (
    <section className="overflow-hidden rounded-xl border border-border-subtle bg-bg-surface shadow-xs">
      <div className="grid gap-5 p-5">
        <FieldGroup label={t('composer.postType.title')}>
          {/* Three post types can be wider than a phone: they scroll inside the card. */}
          <Tabs
            className="app-scrollbar -mx-1 max-w-[calc(100%+0.5rem)] overflow-x-auto px-1 py-px"
            value={draft.postType}
            ariaLabel={t('composer.postType.title')}
            onChange={(postType) => {
              if (postType === draft.postType) return
              mediaByPostType.current[draft.postType] = draft.media
              setDraft((current) => ({
                ...current,
                postType,
                media: mediaByPostType.current[postType] ?? [],
              }))
            }}
            options={
              draft.platform === 'facebook'
                ? [
                    {
                      value: 'facebook_feed',
                      disabled: published,
                      label: (
                        <TabLabel icon={<IconPost />} label={t('composer.postType.facebookFeed')} />
                      ),
                    },
                    {
                      value: 'facebook_reel',
                      disabled: published,
                      label: (
                        <TabLabel icon={<IconReel />} label={t('composer.postType.facebookReel')} />
                      ),
                    },
                    {
                      value: 'facebook_story',
                      disabled: published,
                      label: (
                        <TabLabel
                          icon={<IconMobile />}
                          label={t('composer.postType.facebookStory')}
                        />
                      ),
                    },
                  ]
                : draft.platform === 'instagram'
                  ? [
                      {
                        value: 'instagram_feed',
                        disabled: published,
                        label: (
                          <TabLabel
                            icon={<IconPost />}
                            label={t('composer.postType.instagramFeed')}
                          />
                        ),
                      },
                      {
                        value: 'instagram_reel',
                        disabled: published,
                        label: (
                          <TabLabel
                            icon={<IconReel />}
                            label={t('composer.postType.instagramReel')}
                          />
                        ),
                      },
                      {
                        value: 'instagram_story',
                        disabled: published,
                        label: (
                          <TabLabel
                            icon={<IconMobile />}
                            label={t('composer.postType.instagramStory')}
                          />
                        ),
                      },
                    ]
                  : [
                      {
                        value: 'tiktok_video',
                        disabled: published,
                        label: (
                          <TabLabel
                            icon={<IconVideo />}
                            label={t('composer.postType.tiktokVideo')}
                          />
                        ),
                      },
                      {
                        value: 'tiktok_photo',
                        disabled: published,
                        label: (
                          <TabLabel
                            icon={<IconImage />}
                            label={t('composer.postType.tiktokPhoto')}
                          />
                        ),
                      },
                    ]
            }
          />
        </FieldGroup>

        <Divider />

        <FieldGroup label={t('composer.accounts.postTo')}>
          {published ? (
            <div
              className="flex min-h-10 flex-wrap items-center gap-3 rounded-lg border border-border-subtle bg-bg-surface-subtle px-3 py-2"
              aria-disabled="true"
            >
              {selectedAccounts.map((account) => (
                <SocialAccountLabel
                  key={account.id}
                  name={account.name}
                  avatarUrl={account.avatarUrl}
                />
              ))}
            </div>
          ) : (
            <PlanningAccountMultiSelect
              accounts={accounts}
              selectedIds={draft.targetIds}
              onChange={(targetIds) => setDraft((current) => ({ ...current, targetIds }))}
            />
          )}
        </FieldGroup>

        <Divider />

        <FieldGroup
          label={
            isStoryPost(draft.postType) ? t('composer.media.title') : t('composer.content.caption')
          }
        >
          {isStoryPost(draft.postType) && !published ? (
            <MediaDropzone
              actionLabel={t('composer.media.clickToUpload')}
              description={t('composer.media.dragAndDrop')}
              hint={t('composer.media.storyHint')}
              accept="image/jpeg,image/png,image/webp,video/mp4"
              onFilesSelected={addMedia}
            />
          ) : (
            <div
              className={`overflow-hidden rounded-xl border bg-bg-surface ${sharedCaptionMissing ? 'border-error-500' : captionFocused ? 'border-border-focus ring-2 ring-brand-100' : 'border-border'}`}
            >
              {perAccountCaption ? (
                <p className="px-4 py-3 text-body-sm text-text-tertiary">
                  {t('composer.customization.sharedCaptionHidden')}
                </p>
              ) : (
                <CaptionField
                  tiktok={tiktok}
                  bar={captionBar}
                  value={draft.caption}
                  rows={7}
                  maxLength={captionLimit}
                  placeholder={t('composer.content.captionPlaceholder')}
                  aria-invalid={sharedCaptionMissing || undefined}
                  className="border-0 shadow-none"
                  onFocus={() => setCaptionFocused(true)}
                  onBlur={() => setCaptionFocused(false)}
                  disabled={published && isStoryPost(draft.postType)}
                  onChange={(event) =>
                    setDraft((current) => ({ ...current, caption: event.target.value }))
                  }
                />
              )}
              {perAccountCaption ? captionBar(null) : null}
            </div>
          )}
          {tiktok && !perAccountCaption ? (
            <HashtagTouchingNote
              caption={draft.caption}
              onFix={(caption) => setDraft((current) => ({ ...current, caption }))}
            />
          ) : null}
          {sharedCaptionMissing ? (
            <span role="alert" className="text-caption text-error-700">
              {t('composer.customization.captionRequired')}
            </span>
          ) : null}
          {instagram && !perAccountCaption && !isStoryPost(draft.postType) ? (
            <CaptionLinkNote caption={draft.caption} />
          ) : null}
          {rejectedFiles ? (
            <span role="alert" className="text-caption text-error-700">
              {instagram
                ? t('composer.instagram.rejected', {
                    count: rejectedFiles,
                    size: instagramVideoBytes(draft.postType as InstagramPostType) / 1024 / 1024,
                  })
                : draft.platform === 'tiktok'
                  ? t(
                      draft.postType === 'tiktok_photo'
                        ? 'composer.tiktok.photoRejected'
                        : 'composer.tiktok.videoRejected',
                      { count: rejectedFiles },
                    )
                  : t('composer.media.rejected', { count: rejectedFiles })}
            </span>
          ) : null}
        </FieldGroup>

        {showComment && !perAccountCaption ? (
          <FieldGroup label={t('composer.firstComment.title')} icon={<IconComment aria-hidden />}>
            <Textarea
              value={draft.firstComment}
              autoSize={{ minRows: 2, maxRows: 6 }}
              maxLength={commentLimit}
              aria-label={t('composer.firstComment.title')}
              placeholder={t('composer.firstComment.placeholder')}
              onChange={(event) =>
                setDraft((current) => ({ ...current, firstComment: event.target.value }))
              }
            />
          </FieldGroup>
        ) : null}

        {!published && draft.media.length > 0 ? (
          <>
            <Divider />
            <div className="flex flex-col gap-4 sm:flex-row">
              {/* Dragged into the order they are posted in; the preview follows. */}
              <SortableGrid
                items={draft.media}
                getId={(item) => item.id}
                getLabel={(item) => item.name}
                disabled={published || draft.media.length < 2}
                className={`grid min-w-0 flex-1 gap-3 ${draft.media.length > 1 ? 'md:grid-cols-2' : ''}`}
                onReorder={(media) => setDraft((current) => ({ ...current, media }))}
                renderItem={(item) => {
                  const upload = mediaUploads[item.id]
                  const problem = instagramCheck?.problems[item.id]
                  const warnings = instagramCheck?.warnings[item.id]
                  return (
                    <FileUploadCard
                      key={item.id}
                      name={item.name}
                      preview={{ type: item.type, url: item.url }}
                      size={item.size ?? item.file?.size}
                      status={
                        upload?.status === 'uploaded' ? 'complete' : (upload?.status ?? undefined)
                      }
                      percent={upload?.status === 'uploading' ? upload.percent : undefined}
                      disabled={published}
                      // The play button runs the preview's video; the card itself never plays.
                      playback={
                        item.type === 'video' && playback?.available
                          ? { playing: playback.playing, onToggle: playback.toggle }
                          : undefined
                      }
                      invalid={Boolean(problem)}
                      notice={
                        problem || warnings ? (
                          <InstagramFileNotice
                            item={item}
                            problem={problem}
                            warnings={warnings}
                            onCropped={(cropped) =>
                              setDraft((current) => ({
                                ...current,
                                media: current.media.map((media) =>
                                  media.id === item.id ? cropped : media,
                                ),
                              }))
                            }
                          />
                        ) : undefined
                      }
                      onRetry={onRetryUpload}
                      onRemove={() => {
                        forgetVideoFrames(item.id)
                        if (item.file) {
                          URL.revokeObjectURL(item.url)
                          previewUrls.current.delete(item.url)
                        }
                        setDraft((current) => ({
                          ...current,
                          media: current.media.filter((media) => media.id !== item.id),
                        }))
                      }}
                    />
                  )
                }}
              />
              {reelCover ? (
                <div className="flex shrink-0">
                  <ReelCoverField
                    // As tall as the file card beside it; on narrow screens it sits below instead.
                    className="size-[128px] sm:aspect-square sm:size-auto sm:h-full sm:max-h-[128px]"
                    video={reelCover}
                    thumbnail={draft.thumbnail}
                    onChange={(thumbnail) => setDraft((current) => ({ ...current, thumbnail }))}
                  />
                </div>
              ) : null}
            </div>
            {singleInstagramVideo ? (
              <Alert
                variant="soft"
                tone="warning"
                title={t('composer.instagram.singleVideo')}
                action={
                  <Button
                    size="sm"
                    // The video goes along; the feed tab is left empty.
                    onClick={() => {
                      mediaByPostType.current.instagram_feed = []
                      setDraft((current) => ({ ...current, postType: 'instagram_reel' }))
                    }}
                  >
                    {t('composer.instagram.switchToReel')}
                  </Button>
                }
              />
            ) : null}
          </>
        ) : null}
      </div>

      {instagram ? (
        <div className="grid gap-4 border-t border-border-subtle p-5">
          <span className="flex items-center gap-2 text-label-md text-text-secondary">
            <IconSettings aria-hidden className="text-icon-sm text-text-tertiary" />
            {t('composer.instagram.title')}
          </span>
          <InstagramPostSettings
            draft={draft}
            setDraft={setDraft}
            accounts={selectedAccounts}
            disabled={published}
            aiMade={instagramCheck?.aiMade ?? false}
          />
        </div>
      ) : null}

      {draft.platform === 'tiktok' ? (
        <div className="grid gap-4 border-t border-border-subtle p-5">
          <span className="flex items-center gap-2 text-label-md text-text-secondary">
            <IconSettings aria-hidden className="text-icon-sm text-text-tertiary" />
            {t('composer.tiktok.title')}
          </span>
          <TikTokPostSettings
            draft={draft}
            setDraft={setDraft}
            accounts={selectedAccounts}
            disabled={published}
            onBlockedChange={onTikTokBlockedChange}
          />
        </div>
      ) : null}

      {supportsCaptionPerAccount(draft) ? (
        // Opening the section switches every account to its own caption; closing it returns to
        // the shared caption. The per-account captions stay in the draft either way.
        <details open={perAccountCaption} className="group border-t border-border-subtle">
          <summary
            onClick={(event) => {
              event.preventDefault()
              setDraft((current) =>
                setComposerCaptionMode(
                  current,
                  usesCaptionPerAccount(current) ? 'shared' : 'per_target',
                ),
              )
            }}
            className="flex cursor-pointer list-none items-center gap-2 px-5 py-4 text-label-md text-text-secondary outline-none hover:bg-bg-surface-subtle focus-visible:focus-ring"
          >
            <span>{t('composer.customization.title')}</span>
            <IconChevronDown
              aria-hidden
              className="ms-auto text-icon-sm transition-transform duration-fast group-open:rotate-180"
            />
          </summary>
          <div className="grid gap-4 border-t border-border-subtle p-5">
            {perAccountCaption
              ? selectedAccounts.map((account) => {
                  const caption = draft.captionOverrides[account.id] ?? ''
                  const missing = published
                    ? !caption.trim()
                    : showCaptionErrors && isComposerCaptionMissing(draft, account.id)
                  return (
                    <div
                      key={account.id}
                      className="overflow-hidden rounded-xl border border-border-subtle bg-bg-surface"
                    >
                      <div className="border-b border-border-subtle bg-bg-surface-subtle px-4 py-3">
                        <SocialAccountLabel name={account.name} avatarUrl={account.avatarUrl} />
                      </div>
                      <div className="grid gap-4 p-4">
                        <div className="grid gap-2">
                          <SectionLabel
                            icon={<IconPenLine aria-hidden />}
                            label={t('composer.content.caption')}
                          />
                          <CaptionField
                            tiktok={tiktok}
                            bar={(hashtags) => (
                              <div
                                className={`flex items-center gap-2 text-caption ${tiktok ? 'mt-2' : ''}`}
                              >
                                {missing ? (
                                  <span className="text-error-700">
                                    {t('composer.customization.captionRequired')}
                                  </span>
                                ) : null}
                                {hashtags}
                                <CaptionCounter
                                  caption={caption}
                                  limit={captionLimit}
                                  instagram={instagram}
                                  className={tiktok ? 'ms-auto shrink-0' : 'ms-auto'}
                                />
                              </div>
                            )}
                            value={caption}
                            rows={4}
                            maxLength={captionLimit}
                            aria-label={account.name}
                            placeholder={t('composer.customization.accountCaptionPlaceholder')}
                            onChange={(event) =>
                              setDraft((current) => ({
                                ...current,
                                captionOverrides: {
                                  ...current.captionOverrides,
                                  [account.id]: event.target.value,
                                },
                              }))
                            }
                          />
                          {instagram ? <CaptionLinkNote caption={caption} /> : null}
                          {tiktok ? (
                            <HashtagTouchingNote
                              caption={caption}
                              onFix={(fixed) =>
                                setDraft((current) => ({
                                  ...current,
                                  captionOverrides: {
                                    ...current.captionOverrides,
                                    [account.id]: fixed,
                                  },
                                }))
                              }
                            />
                          ) : null}
                        </div>
                        {showComment ? (
                          <div className="grid gap-2 border-t border-border-subtle pt-4">
                            <SectionLabel
                              icon={<IconComment aria-hidden />}
                              label={t('composer.firstComment.title')}
                            />
                            <Textarea
                              value={draft.firstCommentOverrides[account.id] ?? ''}
                              autoSize={{ minRows: 2, maxRows: 6 }}
                              maxLength={commentLimit}
                              aria-label={t('composer.firstComment.accountLabel', {
                                name: account.name,
                              })}
                              placeholder={t('composer.firstComment.placeholder')}
                              onChange={(event) =>
                                setDraft((current) => ({
                                  ...current,
                                  firstCommentOverrides: {
                                    ...current.firstCommentOverrides,
                                    [account.id]: event.target.value,
                                  },
                                }))
                              }
                            />
                          </div>
                        ) : null}
                      </div>
                    </div>
                  )
                })
              : null}
          </div>
        </details>
      ) : null}
    </section>
  )
}

function FieldGroup({
  label,
  icon,
  children,
}: {
  label: string
  icon?: ReactNode
  children: ReactNode
}) {
  return (
    <div className="grid min-w-0 gap-2">
      <span className="flex items-center gap-2 text-label-md text-text-secondary">
        {icon ? <span className="flex text-icon-sm text-text-tertiary">{icon}</span> : null}
        {label}
      </span>
      {children}
    </div>
  )
}

/** Hashtags are suggested with TikTok's figures, so only for TikTok posts. */
function CaptionField({
  tiktok,
  bar,
  ...props
}: Omit<TextareaProps, 'defaultValue' | 'label' | 'hint'> & {
  tiktok: boolean
  /** What stands under the field, around the hashtags to pick from. */
  bar: (hashtags: ReactNode) => ReactNode
}) {
  if (tiktok) return <HashtagTextarea {...props} bar={bar} />
  return (
    <>
      <Textarea {...props} />
      {bar(null)}
    </>
  )
}

/** Characters against the platform's limit; Instagram also limits hashtags and mentions. */
function CaptionCounter({
  caption,
  limit,
  instagram,
  className,
}: {
  caption: string
  limit: number
  instagram: boolean
  className: string
}) {
  const { t } = useTranslation('planning')
  const counts = instagram ? instagramCaptionCounts(caption) : null
  const over = (value: number, max: number) => (value > max ? 'text-error-700' : '')
  return (
    <span
      className={`flex flex-wrap justify-end gap-x-3 text-caption tabular-nums text-text-tertiary ${className}`}
    >
      {counts ? (
        <>
          <span className={over(counts.hashtags, INSTAGRAM_LIMITS.hashtags)}>
            {t('composer.instagram.hashtags', {
              used: counts.hashtags,
              limit: INSTAGRAM_LIMITS.hashtags,
            })}
          </span>
          <span className={over(counts.mentions, INSTAGRAM_LIMITS.mentions)}>
            {t('composer.instagram.mentions', {
              used: counts.mentions,
              limit: INSTAGRAM_LIMITS.mentions,
            })}
          </span>
        </>
      ) : null}
      <span className={over(caption.length, limit)}>
        {caption.length.toLocaleString()}/{limit.toLocaleString()}
      </span>
    </span>
  )
}

/** Instagram shows links in a caption as plain text. */
function CaptionLinkNote({ caption }: { caption: string }) {
  const { t } = useTranslation('planning')
  return hasCaptionLink(caption) ? (
    <span role="status" className="text-caption text-warning-700">
      {t('composer.instagram.warning.caption_link')}
    </span>
  ) : null
}

function SectionLabel({ icon, label }: { icon: ReactNode; label: string }) {
  return (
    <span className="flex items-center gap-2 text-label-sm text-text-secondary">
      <span className="flex text-icon-sm text-text-tertiary">{icon}</span>
      {label}
    </span>
  )
}

function Divider() {
  return <div className="h-px bg-border-subtle" />
}

function TabLabel({ icon, label }: { icon: ReactNode; label: string }) {
  return (
    <span className="flex items-center gap-2">
      <span aria-hidden className="flex text-icon-sm">
        {icon}
      </span>
      {label}
    </span>
  )
}
