import { describe, expect, it } from 'vitest'
import type { MyPlan, PlanOption, PlanWorkspaceItem } from '../api'
import { keepInput, keptIds, planPrice, planRoom, planWithMore, toggleKept } from './plan'

const plan = (over: Partial<PlanOption>): PlanOption => ({
  id: 'free',
  name: 'Free',
  priceVnd: 0,
  priceUsd: 0,
  aiEnabled: true,
  aiMonthlyCredits: 30,
  maxWorkspaces: 1,
  maxBrands: 1,
  maxChannels: 3,
  maxMembers: 1,
  reportExport: false,
  ...over,
})
const free = plan({})
const pro = plan({ id: 'pro', name: 'Pro', maxBrands: 3, maxChannels: 10, reportExport: true })
const agency = plan({ id: 'agency', name: 'Agency', maxWorkspaces: 10, maxBrands: null })

const tree: PlanWorkspaceItem[] = [
  {
    id: 'w1',
    name: 'W1',
    kept: true,
    brands: [
      {
        id: 'b1',
        name: 'B1',
        kept: true,
        channels: [
          { id: 'c1', name: 'C1', provider: 'facebook', kept: true },
          { id: 'c2', name: 'C2', provider: 'tiktok', kept: false },
        ],
      },
    ],
  },
  {
    id: 'w2',
    name: 'W2',
    kept: false,
    brands: [
      {
        id: 'b2',
        name: 'B2',
        kept: false,
        channels: [{ id: 'c3', name: 'C3', provider: 'facebook', kept: false }],
      },
    ],
  },
]

describe('plan limits', () => {
  it('counts the room left, never below zero, and none without a limit', () => {
    const mine = { plan: pro, usage: { workspaces: 1, brands: 2, channels: 12 } } as MyPlan
    expect(planRoom(mine, 'brands')).toBe(1)
    expect(planRoom(mine, 'channels')).toBe(0)
    expect(planRoom({ ...mine, plan: agency }, 'brands')).toBeNull()
  })

  it('offers the first plan that gives what is missing', () => {
    const plans = [free, pro, agency]
    expect(planWithMore(plans, free, 'brands')).toBe(pro)
    expect(planWithMore(plans, pro, 'brands')).toBe(agency)
    expect(planWithMore(plans, free, 'workspaces')).toBe(agency)
    expect(planWithMore(plans, free, 'reportExport')).toBe(pro)
    expect(planWithMore(plans, agency, 'workspaces')).toBeUndefined()
  })

  it('prices in đồng, in dollars for other languages, and in đồng while there is no rate', () => {
    const priced = { ...pro, priceVnd: 399000, priceUsd: 15 }
    expect(planPrice(priced, 'vi-VN')).toMatch(/^399\.000\s₫$/)
    expect(planPrice(priced, 'en-US')).toBe('$15')
    expect(planPrice({ ...priced, priceUsd: null }, 'en-US')).toBe('₫399,000')
    expect(planPrice({ ...priced, priceVnd: null, priceUsd: null }, 'en-US')).toBeNull()
  })
})

describe('choosing what to keep', () => {
  it('keeps the Brand and Workspace of a channel that is ticked', () => {
    const kept = toggleKept(tree, keptIds(tree), 'c3', true)
    expect(keepInput(tree, kept)).toEqual({
      workspaceIds: ['w1', 'w2'],
      brandIds: ['b1', 'b2'],
      channelIds: ['c1', 'c3'],
    })
  })

  it('drops what is inside a Workspace or Brand that is unticked', () => {
    const none = { workspaceIds: [], brandIds: [], channelIds: [] }
    expect(keepInput(tree, toggleKept(tree, keptIds(tree), 'w1', false))).toEqual(none)
    expect(keepInput(tree, toggleKept(tree, keptIds(tree), 'b1', false))).toEqual({
      ...none,
      workspaceIds: ['w1'],
    })
  })

  it('leaves the Brand when only a channel is unticked', () => {
    expect(keepInput(tree, toggleKept(tree, keptIds(tree), 'c1', false))).toEqual({
      workspaceIds: ['w1'],
      brandIds: ['b1'],
      channelIds: [],
    })
  })
})
