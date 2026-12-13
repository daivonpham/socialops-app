import { describe, expect, it } from 'vitest'
import type { PlanningContent } from '../api'
import {
  canSubmitComposer,
  createComposerDraft,
  createComposerDraftFromAiSuggestion,
  createComposerDraftFromContent,
  setComposerCaptionMode,
  toCreatePlanningContentInput,
  type PlanningComposerDraft,
} from './composer'

const draft = (overrides: Partial<PlanningComposerDraft> = {}): PlanningComposerDraft => ({
  ...createComposerDraft('facebook'),
  targetIds: ['page-a', 'page-b'],
  caption: 'Shared',
  ...overrides,
})

describe('per-account captions', () => {
  it('sends the shared caption only while per-account captions are off', () => {
    const input = toCreatePlanningContentInput(
      'brand-1',
      draft({ captionOverrides: { 'page-a': 'Kept for later' } }),
      'draft',
    )
    expect(input.captionMode).toBe('shared')
    expect(input.caption).toBe('Shared')
    expect(input.publications.map((item) => item.captionOverride)).toEqual([undefined, undefined])
  })

  it('starts every account from the shared caption and sends each caption', () => {
    const enabled = setComposerCaptionMode(
      draft({ captionOverrides: { 'page-b': ' Only B ' } }),
      'per_target',
    )
    expect(enabled.captionOverrides).toEqual({ 'page-a': 'Shared', 'page-b': ' Only B ' })
    const input = toCreatePlanningContentInput('brand-1', enabled, 'draft')
    expect(input.captionMode).toBe('per_target')
    expect(input.publications.map((item) => item.captionOverride)).toEqual(['Shared', 'Only B'])
  })

  it('validates each account caption instead of the shared caption', () => {
    const perAccount = draft({
      caption: '',
      captionMode: 'per_target',
      captionOverrides: { 'page-a': 'A', 'page-b': '' },
    })
    expect(canSubmitComposer(perAccount)).toBe(false)
    expect(
      canSubmitComposer({ ...perAccount, captionOverrides: { 'page-a': 'A', 'page-b': 'B' } }),
    ).toBe(true)
    expect(canSubmitComposer({ ...perAccount, captionMode: 'shared' })).toBe(false)
  })

  it('falls back to the shared caption for a single account', () => {
    const input = toCreatePlanningContentInput(
      'brand-1',
      draft({ targetIds: ['page-a'], captionMode: 'per_target' }),
      'draft',
    )
    expect(input.captionMode).toBe('shared')
    expect(input.publications[0]?.captionOverride).toBeUndefined()
  })

  it('restores the caption mode when editing a saved post', () => {
    const target = { id: 'page-a', name: 'A' }
    const content = {
      id: 'content-1',
      version: 1,
      caption: 'A',
      captionMode: 'per_target',
      mediaType: 'text',
      type: 'facebook_feed',
      platform: 'facebook',
      targets: [target, { id: 'page-b', name: 'B' }],
      publications: [
        { id: 'p-a', socialAccountId: 'page-a', target, captionOverride: 'A', status: 'draft' },
        {
          id: 'p-b',
          socialAccountId: 'page-b',
          target: { id: 'page-b', name: 'B' },
          captionOverride: 'B',
          status: 'draft',
        },
      ],
      status: 'draft',
      approvalStatus: 'none',
      createdAt: '2026-10-30T00:00:00Z',
      createdBy: 'User',
    } satisfies PlanningContent
    expect(createComposerDraftFromContent(content)).toMatchObject({
      captionMode: 'per_target',
      captionOverrides: { 'page-a': 'A', 'page-b': 'B' },
    })
  })

  it('leaves a removed Page out of the form unless the whole post was cancelled', () => {
    const page = (id: string, status: 'draft' | 'cancelled') => ({
      id: `p-${id}`,
      socialAccountId: id,
      target: { id, name: id },
      status,
    })
    const content = {
      id: 'content-2',
      version: 2,
      caption: 'Hello',
      mediaType: 'text',
      type: 'facebook_feed',
      platform: 'facebook',
      targets: [],
      publications: [page('page-a', 'draft'), page('page-b', 'cancelled')],
      status: 'draft',
      approvalStatus: 'none',
      createdAt: '2026-10-30T00:00:00Z',
      createdBy: 'User',
    } satisfies PlanningContent
    expect(createComposerDraftFromContent(content).targetIds).toEqual(['page-a'])
    expect(
      createComposerDraftFromContent({
        ...content,
        status: 'cancelled',
        publications: [page('page-a', 'cancelled'), page('page-b', 'cancelled')],
      }).targetIds,
    ).toEqual(['page-a', 'page-b'])
  })

  it('fills a TikTok post from an AI suggestion, a photo post when it has images', () => {
    const images = [{ id: 'img-1', url: 'https://files.test/1', name: 'ai-1' }]
    const photo = createComposerDraftFromAiSuggestion(
      { platform: 'tiktok', socialAccountIds: ['tt-1'], captions: { 'tt-1': 'Hi' }, images },
      ['tt-1'],
    )
    expect(photo).toMatchObject({
      platform: 'tiktok',
      postType: 'tiktok_photo',
      targetIds: ['tt-1'],
      caption: 'Hi',
      platformSettings: { privacyLevel: '' },
    })
    expect(
      createComposerDraftFromAiSuggestion(
        { platform: 'tiktok', socialAccountIds: ['tt-1'], captions: {}, images: [] },
        ['tt-1'],
      ).postType,
    ).toBe('tiktok_video')
  })

  it('keeps the kind of post and the time the AI was asked for', () => {
    const made = createComposerDraftFromAiSuggestion(
      {
        platform: 'facebook',
        socialAccountIds: ['page-a'],
        captions: { 'page-a': 'Hi' },
        images: [{ id: 'img-1', url: 'https://files.test/1', name: 'ai-1' }],
        format: 'facebook_story',
        scheduledAt: '2026-12-19T09:00',
      },
      ['page-a'],
    )
    expect(made).toMatchObject({
      postType: 'facebook_story',
      publishMode: 'schedule',
      scheduledAt: '2026-12-19T09:00',
    })
    // A kind of another network is not taken.
    expect(
      createComposerDraftFromAiSuggestion(
        {
          platform: 'facebook',
          socialAccountIds: ['page-a'],
          captions: {},
          images: [],
          format: 'tiktok_photo',
        },
        ['page-a'],
      ),
    ).toMatchObject({ postType: 'facebook_feed', publishMode: 'publish_now' })
  })

  it('fills a video post from an AI suggestion with a video', () => {
    const images = [
      { id: 'vid-1', url: 'https://files.test/v', name: 'ai-video', type: 'video' as const },
    ]
    const tiktok = createComposerDraftFromAiSuggestion(
      { platform: 'tiktok', socialAccountIds: ['tt-1'], captions: { 'tt-1': 'Hi' }, images },
      ['tt-1'],
    )
    expect(tiktok).toMatchObject({ postType: 'tiktok_video', media: [{ type: 'video' }] })
    expect(
      createComposerDraftFromAiSuggestion(
        { socialAccountIds: ['page-a'], captions: { 'page-a': 'Hi' }, images },
        ['page-a'],
      ),
    ).toMatchObject({ postType: 'facebook_feed', media: [{ id: 'vid-1', type: 'video' }] })
  })

  it('fills the caption of a suggestion made without Pages and leaves the Pages to pick', () => {
    expect(
      createComposerDraftFromAiSuggestion(
        { socialAccountIds: [], captions: {}, generalCaption: 'For all', images: [] },
        ['page-a', 'page-b'],
      ),
    ).toMatchObject({ targetIds: [], caption: 'For all', captionMode: 'shared' })
  })

  it('fills a post from an AI suggestion, per Page only when the captions differ', () => {
    const images = [{ id: 'img-1', url: 'https://files.test/1', name: 'ai-1' }]
    const shared = createComposerDraftFromAiSuggestion(
      {
        socialAccountIds: ['page-a', 'page-b'],
        captions: { 'page-a': 'Hi', 'page-b': 'Hi' },
        images,
      },
      ['page-a', 'page-b'],
    )
    expect(shared).toMatchObject({
      platform: 'facebook',
      postType: 'facebook_feed',
      targetIds: ['page-a', 'page-b'],
      caption: 'Hi',
      captionMode: 'shared',
      media: [{ id: 'img-1', type: 'image', url: 'https://files.test/1', name: 'ai-1' }],
    })
    const perPage = createComposerDraftFromAiSuggestion(
      {
        socialAccountIds: ['page-a', 'page-b', 'page-gone'],
        captions: { 'page-a': 'A', 'page-b': 'B', 'page-gone': 'C' },
        images: [],
      },
      ['page-a', 'page-b'],
    )
    expect(perPage).toMatchObject({
      targetIds: ['page-a', 'page-b'],
      captionMode: 'per_target',
      captionOverrides: { 'page-a': 'A', 'page-b': 'B' },
    })
  })
})
