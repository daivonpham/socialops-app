import { describe, expect, it } from 'vitest'
import type { OverviewDetailsDto, OverviewPlatformRow, OverviewSummaryDto } from '../api'
import { buildHighlights } from './highlights'

const platform = (row: Partial<OverviewPlatformRow> & Pick<OverviewPlatformRow, 'platform'>) => ({
  accounts: 1,
  views: 0,
  viewsChange: null,
  engagements: 0,
  engagementsChange: null,
  engagementRate: 0,
  followers: 0,
  netFollowers: 0,
  posts: 0,
  viewsPerPost: 0,
  engagementsPerPost: 0,
  share: { posts: 0, views: 0, engagements: 0 },
  ...row,
})

const kpi = (change: number | null) => ({
  value: 0,
  previous: 0,
  change,
  byPlatform: { facebook: 0, instagram: 0, tiktok: 0 },
})

const summary = (overrides: Partial<OverviewSummaryDto> = {}): OverviewSummaryDto => ({
  period: { since: '2026-11-01', until: '2026-11-30', days: 30, timeZone: 'Asia/Ho_Chi_Minh' },
  kpis: {
    views: kpi(40),
    engagements: kpi(null),
    engagementRate: kpi(null),
    followers: kpi(null),
    netFollowers: kpi(null),
    posts: kpi(-50),
  },
  trend: {
    labels: [],
    views: { facebook: [], instagram: [], tiktok: [], previous: [] },
    engagements: { facebook: [], instagram: [], tiktok: [], previous: [] },
  },
  platforms: [
    platform({
      platform: 'facebook',
      views: 1100,
      viewsChange: 10,
      engagementRate: 2,
      posts: 7,
      netFollowers: -12,
      share: { posts: 70, views: 30, engagements: 20 },
    }),
    platform({
      platform: 'tiktok',
      views: 3000,
      viewsChange: 50,
      engagementRate: 6,
      posts: 3,
      share: { posts: 30, views: 70, engagements: 80 },
    }),
  ],
  accounts: [],
  connections: [],
  dataSince: { facebook: null, instagram: null, tiktok: null },
  ...overrides,
})

const details: OverviewDetailsDto = {
  topContent: { engagementRate: [], views: [], engagements: [] },
  postingTimes: {
    cells: [],
    best: { day: 3, slot: 9 },
    bestByPlatform: { facebook: null, instagram: null, tiktok: null },
  },
  formats: [
    {
      platform: 'tiktok',
      format: 'video',
      posts: 3,
      averageViews: 1000,
      averageEngagements: 60,
      engagementRate: 6,
    },
    {
      platform: 'facebook',
      format: 'reel',
      posts: 2,
      averageViews: 500,
      averageEngagements: 10,
      engagementRate: 2,
    },
  ],
}

describe('buildHighlights', () => {
  it('tells the direction first, then what went wrong, then what to do', () => {
    const keys = buildHighlights(summary(), details).map((item) => item.key)
    expect(keys).toEqual([
      'viewsUp',
      'growthDriver',
      'postingDown',
      'followersLost',
      'efficientPlatform',
      'engagementGap',
    ])
  })

  it('names the platform behind the rise and the gap between platforms', () => {
    const items = buildHighlights(summary(), details)
    // TikTok gained 1000 of the 1100 views added.
    expect(items.find((item) => item.key === 'growthDriver')).toMatchObject({
      platform: 'tiktok',
      values: { share: 91 },
    })
    expect(items.find((item) => item.key === 'engagementGap')).toMatchObject({
      platform: 'tiktok',
      values: { times: 3, other: 'facebook' },
    })
  })

  it('adds the content tips once the details are in, when there is room', () => {
    const calm = summary({
      kpis: { ...summary().kpis, views: kpi(2), posts: kpi(0) },
      platforms: summary().platforms.map((row) => ({
        ...row,
        viewsChange: null,
        netFollowers: 0,
        engagementRate: 3,
        share: { posts: 50, views: 50, engagements: 50 },
      })),
    })
    expect(buildHighlights(calm)).toEqual([])
    expect(buildHighlights(calm, details).map((item) => item.key)).toEqual([
      'bestTime',
      'bestFormat',
    ])
  })

  it('compares platforms only when the Brand has more than one', () => {
    const single = summary({
      platforms: [summary().platforms[0]!, platform({ platform: 'tiktok', accounts: 0 })],
    })
    const keys = buildHighlights(single).map((item) => item.key)
    expect(keys).not.toContain('growthDriver')
    expect(keys).not.toContain('engagementGap')
  })

  it('does not credit the whole rise to a platform when the other had nothing to compare', () => {
    // TikTok had no views in either period: Facebook "bringing 100%" says nothing.
    const quiet = summary({
      platforms: [
        summary().platforms[0]!,
        platform({ platform: 'tiktok', views: 0, viewsChange: null }),
      ],
    })
    expect(buildHighlights(quiet).map((item) => item.key)).not.toContain('growthDriver')
  })
})
