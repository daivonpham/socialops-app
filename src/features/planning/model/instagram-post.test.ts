import { describe, expect, it } from 'vitest'
import type { PlanningPublication } from '../api'
import {
  canSubmitComposer,
  createComposerDraft,
  createComposerDraftFromAiSuggestion,
  toCreatePlanningContentInput,
  type PlanningComposerDraft,
} from './composer'
import {
  describeInstagramProblem,
  hasCaptionLink,
  instagramCaptionCounts,
  instagramFileProblem,
  isInstagramCaptionValid,
} from './instagram-post'
import {
  canDiscardPublication,
  canRecheckPublication,
  canRetryPublication,
} from './publication-actions'

const media = (id: string, type: 'image' | 'video') => ({ id, type, url: `/${id}`, name: id })
const draft = (overrides: Partial<PlanningComposerDraft> = {}): PlanningComposerDraft => ({
  ...createComposerDraft('instagram'),
  targetIds: ['ig-1', 'ig-2'],
  caption: 'Hello',
  ...overrides,
})

describe('Instagram composer', () => {
  it('takes one photo or 2 to 10 mixed files as a feed post, and sends one video to Reels [R1]', () => {
    const feed = (files: PlanningComposerDraft['media']) =>
      canSubmitComposer(draft({ media: files }))
    expect(feed([])).toBe(false)
    expect(feed([media('a', 'image')])).toBe(true)
    expect(feed([media('a', 'video')])).toBe(false)
    expect(feed([media('a', 'video'), media('b', 'image')])).toBe(true)
    expect(feed(Array.from({ length: 11 }, (_, i) => media(`${i}`, 'image')))).toBe(false)
    expect(
      canSubmitComposer(draft({ postType: 'instagram_reel', media: [media('a', 'video')] })),
    ).toBe(true)
    expect(
      canSubmitComposer(draft({ postType: 'instagram_story', media: [media('a', 'image')] })),
    ).toBe(true)
  })

  it('sends a first comment but no link, and neither comment nor caption with a story [R2]', () => {
    const filled = { link: 'https://a.example', firstComment: 'Hi', media: [media('a', 'image')] }
    const feed = toCreatePlanningContentInput('b', draft(filled), 'draft')
    expect(feed).toMatchObject({ caption: 'Hello', firstComment: 'Hi' })
    expect(feed.link).toBeUndefined()
    expect(feed.platformSettings).toEqual({ shareToFeed: true, aiGenerated: false })
    const story = toCreatePlanningContentInput(
      'b',
      draft({ ...filled, postType: 'instagram_story', captionMode: 'per_target' }),
      'draft',
    )
    expect(story).toMatchObject({ caption: '', captionMode: 'shared', firstComment: null })
  })

  it('opens an AI suggestion with one video as a Reel and the rest as a feed post [R3]', () => {
    const suggest = (types: Array<'image' | 'video'>) =>
      createComposerDraftFromAiSuggestion(
        {
          platform: 'instagram',
          socialAccountIds: ['ig-1'],
          captions: { 'ig-1': 'Hi' },
          images: types.map((type, i) => media(`${i}`, type)),
        },
        ['ig-1'],
      ).postType
    expect(suggest(['video'])).toBe('instagram_reel')
    expect(suggest(['video', 'image'])).toBe('instagram_feed')
    expect(suggest([])).toBe('instagram_feed')
  })
})

describe('Instagram rules', () => {
  it('counts hashtags and mentions, not email addresses [R4]', () => {
    expect(instagramCaptionCounts('Xin chào #cà_phê #a @shop.vn mail a@b.vn')).toMatchObject({
      hashtags: 2,
      mentions: 1,
    })
    expect(isInstagramCaptionValid('#a '.repeat(30))).toBe(true)
    expect(isInstagramCaptionValid('#a '.repeat(31))).toBe(false)
    expect(isInstagramCaptionValid('@a '.repeat(21))).toBe(false)
    expect(isInstagramCaptionValid('a'.repeat(2201))).toBe(false)
    expect(hasCaptionLink('see https://a.example')).toBe(true)
  })

  it('checks picture shapes on feed posts only, at the edges [R4]', () => {
    const image = (width: number, height: number, type: 'instagram_feed' | 'instagram_story') =>
      instagramFileProblem(type, 'm', { type: 'image', width, height })?.code
    expect(image(1080, 1350, 'instagram_feed')).toBeUndefined()
    expect(image(1910, 1000, 'instagram_feed')).toBeUndefined()
    expect(image(1080, 1920, 'instagram_feed')).toBe('INSTAGRAM_ASPECT_RATIO')
    expect(image(1080, 1920, 'instagram_story')).toBeUndefined()
  })

  it('stands at the very edges the API stands at [R4]', () => {
    const MB = 1024 * 1024
    const video = (type: 'instagram_reel' | 'instagram_story', extra: object) =>
      instagramFileProblem(type, 'm', {
        type: 'video',
        width: 1080,
        height: 1920,
        durationMs: 10_000,
        ...extra,
      })?.code
    const long = 'INSTAGRAM_VIDEO_DURATION'
    const heavy = 'INSTAGRAM_VIDEO_TOO_LARGE'
    expect(video('instagram_reel', { durationMs: 3_000, size: 300 * MB, width: 1920 })).toBe(
      undefined,
    )
    expect(video('instagram_reel', { durationMs: 2_999 })).toBe(long)
    expect(video('instagram_reel', { durationMs: 900_001 })).toBe(long)
    expect(video('instagram_reel', { size: 300 * MB + 1 })).toBe(heavy)
    expect(video('instagram_story', { size: 100 * MB })).toBeUndefined()
    expect(video('instagram_story', { size: 100 * MB + 1 })).toBe(heavy)
    expect(video('instagram_reel', { width: 1921 })).toBe('INSTAGRAM_VIDEO_TOO_WIDE')
    expect(isInstagramCaptionValid('a'.repeat(2200))).toBe(true)
    expect(isInstagramCaptionValid('@a '.repeat(20))).toBe(true)
    // Counted as it will read, without its Markdown.
    expect(isInstagramCaptionValid(`**${'a'.repeat(2200)}**`)).toBe(true)
  })

  it('checks a video’s length, size and width by kind of post [R4]', () => {
    const video = (type: 'instagram_reel' | 'instagram_story', extra: object) =>
      instagramFileProblem(type, 'm', {
        type: 'video',
        width: 1080,
        height: 1920,
        durationMs: 60_000,
        ...extra,
      })
    expect(video('instagram_story', {})).toBeNull()
    expect(video('instagram_story', { durationMs: 60_001 })?.code).toBe('INSTAGRAM_VIDEO_DURATION')
    expect(video('instagram_reel', { durationMs: 900_000 })).toBeNull()
    expect(video('instagram_reel', { width: 2160 })?.code).toBe('INSTAGRAM_VIDEO_TOO_WIDE')
    const heavy = video('instagram_story', { size: 101 * 1024 * 1024 })!
    expect(describeInstagramProblem(heavy)).toEqual({ actual: '101 MB', limit: '100 MB' })
  })
})

describe('what can be done with an Instagram post', () => {
  const publication = (extra: Partial<PlanningPublication>) =>
    ({ id: 'p', status: 'failed', ...extra }) as PlanningPublication

  it('looks up an unknown outcome again instead of posting twice [R6]', () => {
    const unknown = publication({ status: 'unknown' })
    expect(canRetryPublication(unknown, 'instagram')).toBe(false)
    expect(canRecheckPublication(unknown, 'instagram')).toBe(true)
    expect(canRetryPublication(unknown, 'facebook')).toBe(true)
    expect(canRecheckPublication(unknown, 'facebook')).toBe(false)
    expect(canDiscardPublication(unknown, 'instagram')).toBe(true)
    expect(canDiscardPublication({ ...unknown, externalPostId: '1' }, 'instagram')).toBe(false)
  })

  it('retries what failed before posting, not what must be edited or was flagged [R6]', () => {
    const failed = (errorCode: string, providerPhase?: string) =>
      canRetryPublication(publication({ errorCode, providerPhase }), 'instagram')
    expect(failed('INSTAGRAM_PROCESSING_TIMEOUT', 'containers')).toBe(true)
    expect(failed('INSTAGRAM_UNAVAILABLE', 'publish_sent')).toBe(false)
    expect(failed('INSTAGRAM_SPAM_BLOCKED')).toBe(false)
    expect(failed('INSTAGRAM_ASPECT_RATIO')).toBe(false)
  })
})
