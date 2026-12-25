import { describe, expect, it } from 'vitest'
import { availablePlatforms, totalAccounts } from '@/features/social-accounts'
import { orDash, sumKnown } from './format'
import { needsProfessional } from './health'

describe('Instagram figures and accounts', () => {
  it('shows what Instagram left out as a dash, and a real zero as zero [R12]', () => {
    expect(orDash(null, String)).toBe('—')
    expect(orDash(undefined, String)).toBe('—')
    expect(orDash(0, String)).toBe('0')
    expect(sumKnown([1, null, 2])).toBe(3)
    expect(sumKnown([0, null])).toBe(0)
    expect(sumKnown([null, null])).toBeNull()
  })

  it('knows when signing in again would change nothing [R13]', () => {
    expect(needsProfessional({ issue: 'not_professional' })).toBe(true)
    expect(needsProfessional({ issue: 'scope_missing' })).toBe(false)
    expect(needsProfessional({ issue: 'not_shared' })).toBe(false)
    expect(needsProfessional({ issue: null })).toBe(false)
  })

  it('offers Instagram once it is open to the Workspace, or already in use [R9]', () => {
    const counts = { facebook: 1, tiktok: 0, instagram: 0, instagramAvailable: false }
    expect(availablePlatforms(undefined)).not.toContain('instagram')
    expect(availablePlatforms(counts)).toEqual(['facebook', 'tiktok'])
    expect(availablePlatforms({ ...counts, instagramAvailable: true })).toContain('instagram')
    expect(availablePlatforms({ ...counts, instagram: 2 })).toContain('instagram')
    expect(totalAccounts({ ...counts, instagram: 2 })).toBe(3)
  })
})
