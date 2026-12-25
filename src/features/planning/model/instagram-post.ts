import { toPlainCaption } from '@/shared/lib/plainCaption'
import type { InstagramPostProblem, InstagramPostType } from '../api'

const MB = 1024 * 1024

/** Instagram's own limits, the same the API checks a post with before it goes out. */
export const INSTAGRAM_LIMITS = {
  caption: 2200,
  hashtags: 30,
  mentions: 20,
  carousel: { min: 2, max: 10 },
  /** 4:5 up to 1.91:1. */
  imageRatio: { min: 0.8, max: 1.91 },
  reel: { minMs: 3_000, maxMs: 15 * 60_000, bytes: 300 * MB },
  story: { minMs: 3_000, maxMs: 60_000, bytes: 100 * MB },
  videoMaxWidth: 1920,
} as const

/** Sizes are whole pixels, so a picture cut to 4:5 can miss it by a hair. */
const RATIO_SLACK = 0.001

const videoRule = (type: InstagramPostType) =>
  type === 'instagram_story' ? INSTAGRAM_LIMITS.story : INSTAGRAM_LIMITS.reel

/** The heaviest video this kind of post takes, in bytes. */
export const instagramVideoBytes = (type: InstagramPostType): number => videoRule(type).bytes

/** What the browser can tell about a picked file before it is stored. */
export type MediaFacts = {
  type: 'image' | 'video'
  size?: number
  width: number
  height: number
  /** Videos only. */
  durationMs?: number
}

/** Hashtags and @ mentions, counted the way the API does. */
export function instagramCaptionCounts(caption: string) {
  const text = toPlainCaption(caption)
  return {
    characters: text.length,
    hashtags: (text.match(/#[\p{L}\p{N}_]+/gu) ?? []).length,
    mentions: (text.match(/(?<![\p{L}\p{N}_.])@[A-Za-z0-9_.]+/gu) ?? []).length,
  }
}

export function isInstagramCaptionValid(caption: string): boolean {
  const { characters, hashtags, mentions } = instagramCaptionCounts(caption)
  return (
    characters <= INSTAGRAM_LIMITS.caption &&
    hashtags <= INSTAGRAM_LIMITS.hashtags &&
    mentions <= INSTAGRAM_LIMITS.mentions
  )
}

/** Links in an Instagram caption cannot be tapped. */
export const hasCaptionLink = (caption: string): boolean => /https?:\/\/|www\./iu.test(caption)

/**
 * What the browser already knows is wrong with a picked file, so it shows before the upload ends.
 * The API checks the stored file again, along with what only it can read (codec, frame rate).
 */
export function instagramFileProblem(
  type: InstagramPostType,
  mediaId: string,
  facts: MediaFacts,
): InstagramPostProblem | null {
  const { width, height, durationMs, size } = facts
  const ratio = width / height
  if (facts.type === 'image') {
    const { min, max } = INSTAGRAM_LIMITS.imageRatio
    return type === 'instagram_feed' && (ratio < min - RATIO_SLACK || ratio > max + RATIO_SLACK)
      ? {
          code: 'INSTAGRAM_ASPECT_RATIO',
          mediaId,
          actual: `${width}x${height}`,
          limit: '4:5 – 1.91:1',
        }
      : null
  }
  const rule = videoRule(type)
  if (size !== undefined && size > rule.bytes)
    return { code: 'INSTAGRAM_VIDEO_TOO_LARGE', mediaId, actual: size, limit: rule.bytes }
  if (durationMs !== undefined && (durationMs < rule.minMs || durationMs > rule.maxMs))
    return {
      code: 'INSTAGRAM_VIDEO_DURATION',
      mediaId,
      actual: Math.round(durationMs / 100) / 10,
      limit: `${rule.minMs / 1000}–${rule.maxMs / 1000}`,
    }
  if (width > INSTAGRAM_LIMITS.videoMaxWidth)
    return {
      code: 'INSTAGRAM_VIDEO_TOO_WIDE',
      mediaId,
      actual: width,
      limit: INSTAGRAM_LIMITS.videoMaxWidth,
    }
  return null
}

/**
 * How a problem's numbers read next to its file: sizes in MB, durations in seconds and so on.
 * `null` when there is nothing to compare.
 */
export function describeInstagramProblem(
  problem: InstagramPostProblem,
): { actual: string; limit: string } | null {
  if (problem.actual === undefined || problem.limit === undefined) return null
  const show: Record<string, (value: string | number) => string> = {
    INSTAGRAM_VIDEO_TOO_LARGE: (value) => `${Math.ceil(Number(value) / MB)} MB`,
    INSTAGRAM_VIDEO_BITRATE: (value) => `${Math.round(Number(value) / 100_000) / 10} Mbps`,
    INSTAGRAM_VIDEO_DURATION: (value) => `${value} s`,
    INSTAGRAM_VIDEO_TOO_WIDE: (value) => `${value} px`,
    INSTAGRAM_VIDEO_FRAME_RATE: (value) =>
      `${typeof value === 'number' ? Math.round(value * 100) / 100 : value} fps`,
  }
  const format = show[problem.code] ?? String
  return { actual: format(problem.actual), limit: format(problem.limit) }
}
