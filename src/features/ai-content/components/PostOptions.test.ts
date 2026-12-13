import { describe, expect, it } from 'vitest'
import type { AiGeneration } from '../api'
import { currentPlan, initialPlan, keepPlan, toLocalInput } from './PostOptions'

const post = (publishAt: string | null) =>
  ({ id: 'post-1', platform: 'tiktok', publishAt }) as unknown as AiGeneration

describe('currentPlan', () => {
  const first = new Date(Date.now() + 86_400_000).toISOString()
  const moved = new Date(Date.now() + 2 * 86_400_000).toISOString()

  it('starts on the time the request named', () => {
    expect(currentPlan(post(first), undefined)).toMatchObject({
      when: 'schedule',
      time: toLocalInput(first),
    })
  })

  it('keeps what the person chose while the time stays', () => {
    const chosen = { ...initialPlan(post(first)), when: 'now' as const }
    expect(currentPlan(post(first), keepPlan(post(first), chosen))).toBe(chosen)
  })

  it('follows the AI to a new time, keeping the TikTok choices', () => {
    const chosen = initialPlan(post(first))
    chosen.tiktok = { ...chosen.tiktok, privacyLevel: 'PUBLIC_TO_EVERYONE', allowComment: true }
    expect(currentPlan(post(moved), keepPlan(post(first), chosen))).toEqual({
      when: 'schedule',
      time: toLocalInput(moved),
      tiktok: chosen.tiktok,
    })
  })
})
