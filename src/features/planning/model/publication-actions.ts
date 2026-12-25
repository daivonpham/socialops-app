import type { PlanningPlatform, PlanningPublication } from '../api'

/**
 * TikTok refusals that must not be sent again as they are: TikTok says not to retry (spam flags, a
 * ban, the daily cap, a removed authorization), or the file or a setting must change first.
 */
const TIKTOK_NO_RETRY = [
  'TIKTOK_POST_AUTH_REMOVED',
  'TIKTOK_POSTING_BANNED',
  'TIKTOK_POST_SPAM_TEXT',
  'TIKTOK_POST_SPAM',
  'TIKTOK_DAILY_POST_LIMIT',
  'TIKTOK_POST_FILE_FORMAT',
  'TIKTOK_POST_DURATION',
  'TIKTOK_POST_FRAME_RATE',
  'TIKTOK_POST_PICTURE_SIZE',
  'TIKTOK_PRIVACY_LEVEL_INVALID',
  'TIKTOK_UNAUDITED_PRIVATE_ONLY',
]

/** Instagram refusals of the post itself: flagged as spam, or the post must be edited first. */
const INSTAGRAM_NO_RETRY = [
  'INSTAGRAM_SPAM_BLOCKED',
  'INSTAGRAM_MEDIA_REQUIRED',
  'INSTAGRAM_FEED_SINGLE_VIDEO',
  'INSTAGRAM_REEL_VIDEO_REQUIRED',
  'INSTAGRAM_STORY_SINGLE_MEDIA',
  'INSTAGRAM_CAROUSEL_SIZE',
  'INSTAGRAM_CAPTION_TOO_LONG',
  'INSTAGRAM_TOO_MANY_HASHTAGS',
  'INSTAGRAM_TOO_MANY_MENTIONS',
  'INSTAGRAM_IMAGE_TOO_LARGE',
  'INSTAGRAM_IMAGE_FORMAT',
  'INSTAGRAM_ASPECT_RATIO',
  'INSTAGRAM_VIDEO_TOO_LARGE',
  'INSTAGRAM_VIDEO_DURATION',
  'INSTAGRAM_VIDEO_TOO_WIDE',
  'INSTAGRAM_VIDEO_FRAME_RATE',
  'INSTAGRAM_VIDEO_BITRATE',
  'INSTAGRAM_VIDEO_FORMAT',
  'INSTAGRAM_AUDIO_FORMAT',
  'INSTAGRAM_COVER_INVALID',
  'INSTAGRAM_REQUEST_FAILED',
]

/**
 * A failed account never got the post, so it can be published again. An expired or missing token
 * included: the API checks the current connection and explains if it still needs reconnecting. A
 * refused permission or rejected content must be fixed first.
 *
 * An unknown outcome may be posted again after a warning, except on Instagram: there the post is
 * looked up again instead, as Instagram can tell whether it went out.
 */
export function canRetryPublication(
  publication: PlanningPublication,
  platform: PlanningPlatform,
): boolean {
  if (publication.status === 'unknown') return platform !== 'instagram'
  return (
    publication.status === 'failed' &&
    !publication.externalPostId &&
    !(platform === 'instagram' && publication.providerPhase === 'publish_sent') &&
    ![
      'FACEBOOK_PERMISSION_MISSING',
      'FACEBOOK_PUBLISH_PERMISSION_MISSING',
      'FACEBOOK_REQUEST_FAILED',
      'INVALID_MEDIA',
      ...TIKTOK_NO_RETRY,
      ...INSTAGRAM_NO_RETRY,
    ].includes(publication.errorCode ?? '')
  )
}

/** The outcome can be looked up again instead of posting twice. */
export function canRecheckPublication(
  publication: PlanningPublication,
  platform: PlanningPlatform,
): boolean {
  return platform === 'instagram' && publication.status === 'unknown'
}

/**
 * An uncertain post can be dropped: deleted on Facebook when its ID is known, otherwise only here.
 * Instagram posts cannot be deleted from SocialOps, so one with an ID stays.
 */
export function canDiscardPublication(
  publication: PlanningPublication,
  platform: PlanningPlatform,
): boolean {
  return (
    ['unknown', 'delete_unknown'].includes(publication.status) &&
    !(platform === 'instagram' && Boolean(publication.externalPostId))
  )
}
