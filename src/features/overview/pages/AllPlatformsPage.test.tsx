import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it } from 'vitest'
import type { PlanningSummary } from '@/features/planning'
import { PermissionsContext } from '@/shared/permissions'
import { renderRoutes, scopeValue } from '@/test/render'
import type { SocialAccountCounts } from '@/features/social-accounts'
import { server } from '@/test/server'
import type { OverviewDetailsDto, OverviewKpi, OverviewSummaryDto } from '../api'
import AllPlatformsPage from './AllPlatformsPage'

const kpi = (facebook: number, tiktok: number, change: number | null = null): OverviewKpi => ({
  value: facebook + tiktok,
  previous: 0,
  change,
  byPlatform: { facebook, instagram: 0, tiktok },
})

const summary = (): OverviewSummaryDto => ({
  period: { since: '2026-11-01', until: '2026-11-30', days: 30, timeZone: 'Asia/Ho_Chi_Minh' },
  kpis: {
    views: kpi(4_000, 16_000, 42.5),
    engagements: kpi(120, 1_380, 10),
    engagementRate: {
      value: 7.5,
      previous: 6,
      change: 25,
      byPlatform: { facebook: 3, instagram: 0, tiktok: 8.63 },
    },
    followers: kpi(1_200, 800),
    netFollowers: kpi(-15, 90),
    posts: kpi(14, 6),
  },
  trend: {
    labels: ['2026-11-29', '2026-11-30'],
    views: {
      facebook: [2_000, 2_000],
      instagram: [0, 0],
      tiktok: [8_000, 8_000],
      previous: [7_000, 7_000],
    },
    engagements: {
      facebook: [60, 60],
      instagram: [0, 0],
      tiktok: [690, 690],
      previous: [500, 500],
    },
  },
  platforms: [
    {
      platform: 'facebook',
      accounts: 2,
      views: 4_000,
      viewsChange: 5,
      engagements: 120,
      engagementsChange: -4,
      engagementRate: 3,
      followers: 1_200,
      netFollowers: -15,
      posts: 14,
      viewsPerPost: 286,
      engagementsPerPost: 9,
      share: { posts: 70, views: 20, engagements: 8 },
    },
    {
      platform: 'tiktok',
      accounts: 1,
      views: 16_000,
      viewsChange: 60,
      engagements: 1_380,
      engagementsChange: 12,
      engagementRate: 8.63,
      followers: 800,
      netFollowers: 90,
      posts: 6,
      viewsPerPost: 2_667,
      engagementsPerPost: 230,
      share: { posts: 30, views: 80, engagements: 92 },
    },
  ],
  accounts: [
    {
      platform: 'facebook',
      id: 'page-1',
      name: 'Cafe Page',
      followers: 1_000,
      netFollowers: -15,
      views: 3_000,
      viewsChange: 5,
      engagements: 100,
      engagementRate: 3.33,
      posts: 10,
      viewsSeries: [1_500, 1_500],
    },
    {
      platform: 'facebook',
      id: 'page-2',
      name: 'Second Page',
      followers: 200,
      netFollowers: 0,
      views: 1_000,
      viewsChange: null,
      engagements: 20,
      engagementRate: 2,
      posts: 4,
      viewsSeries: [500, 500],
    },
    {
      platform: 'tiktok',
      id: 'tt-1',
      name: 'Cafe TikTok',
      followers: 800,
      netFollowers: 90,
      views: 16_000,
      viewsChange: 60,
      engagements: 1_380,
      engagementRate: 8.63,
      posts: 6,
      viewsSeries: [8_000, 8_000],
    },
  ],
  connections: [
    {
      platform: 'facebook',
      id: 'page-1',
      name: 'Cafe Page',
      health: 'connected',
      sync: 'ok',
      lastSyncedAt: '2026-12-01T01:00:00.000Z',
      errorCode: null,
    },
    {
      platform: 'facebook',
      id: 'page-2',
      name: 'Second Page',
      health: 'connected',
      sync: 'ok',
      lastSyncedAt: '2026-12-01T01:00:00.000Z',
      errorCode: null,
    },
    {
      platform: 'tiktok',
      id: 'tt-1',
      name: 'Cafe TikTok',
      health: 'connected',
      sync: 'ok',
      lastSyncedAt: '2026-12-01T01:00:00.000Z',
      errorCode: null,
    },
  ],
  dataSince: { facebook: '2026-01-01', instagram: null, tiktok: '2026-01-01' },
})

const details = (): OverviewDetailsDto => ({
  topContent: {
    engagementRate: [
      {
        platform: 'tiktok',
        id: 'video-9',
        accountId: 'tt-1',
        accountName: 'Cafe TikTok',
        text: 'Cold brew launch',
        format: 'video',
        createdAt: '2026-11-20T12:00:00.000Z',
        views: 9_000,
        engagements: 900,
        engagementRate: 10,
      },
      {
        platform: 'facebook',
        id: '111_222',
        accountId: 'page-1',
        accountName: 'Cafe Page',
        text: 'Menu photos',
        format: 'photo',
        createdAt: '2026-11-21T12:00:00.000Z',
        views: 1_000,
        engagements: 50,
        engagementRate: 5,
      },
    ],
    views: [],
    engagements: [],
  },
  postingTimes: {
    cells: [{ day: 3, slot: 9, posts: 3, engagementRate: 9 }],
    best: { day: 3, slot: 9 },
    bestByPlatform: { facebook: { day: 0, slot: 4 }, instagram: null, tiktok: { day: 3, slot: 9 } },
  },
  formats: [
    {
      platform: 'tiktok',
      format: 'video',
      posts: 6,
      averageViews: 2_667,
      averageEngagements: 230,
      engagementRate: 8.63,
    },
    {
      platform: 'facebook',
      format: 'reel',
      posts: 3,
      averageViews: 900,
      averageEngagements: 40,
      engagementRate: 4.44,
    },
  ],
})

const planning = (): PlanningSummary => ({
  since: '2026-11-01T00:00:00.000Z',
  until: '2026-12-01T00:00:00.000Z',
  publishedInRange: 20,
  scheduledNext7Days: 3,
  nextScheduledAt: null,
  needsAction: 1,
  inProgress: 0,
  drafts: 2,
  pendingApproval: 0,
  upcoming: Array.from({ length: 14 }, (_, index) => ({
    date: `2026-12-${String(index + 1).padStart(2, '0')}`,
    scheduled: index % 3 === 0 ? 1 : 0,
  })),
})

describe('AllPlatformsPage', () => {
  let counts: SocialAccountCounts
  let summaryBody: OverviewSummaryDto
  let summaryStatus: number
  let detailsStatus: number
  /** Released by a test to let the summary answer, to see what waits for it. */
  let releaseSummary: () => void
  let holdSummary: boolean
  const requests: string[] = []
  const summaryQueries: URLSearchParams[] = []

  beforeEach(() => {
    counts = { facebook: 2, instagram: 0, tiktok: 1, instagramAvailable: false }
    summaryBody = summary()
    summaryStatus = 200
    detailsStatus = 200
    holdSummary = false
    requests.length = 0
    summaryQueries.length = 0
    server.use(
      http.get('*/api/brands/:brandId/social-accounts/counts', () =>
        HttpResponse.json({ data: counts }),
      ),
      http.get('*/api/brands/:brandId/overview/summary', async ({ request }) => {
        requests.push('summary')
        summaryQueries.push(new URL(request.url).searchParams)
        if (holdSummary) await new Promise<void>((resolve) => (releaseSummary = resolve))
        return summaryStatus === 200
          ? HttpResponse.json({ data: summaryBody })
          : HttpResponse.json(
              { error: { code: 'INTERNAL_ERROR', message: 'down' } },
              { status: summaryStatus },
            )
      }),
      http.get('*/api/brands/:brandId/overview/details', () => {
        requests.push('details')
        return detailsStatus === 200
          ? HttpResponse.json({ data: details() })
          : HttpResponse.json(
              { error: { code: 'INTERNAL_ERROR', message: 'down' } },
              { status: detailsStatus },
            )
      }),
      http.get('*/api/brands/:brandId/planning/summary', () =>
        HttpResponse.json({ data: planning() }),
      ),
    )
  })

  const renderPage = (path = '/all-platforms', granted = ['analytics.view']) =>
    renderRoutes(
      [
        {
          path: '/all-platforms',
          element: (
            <PermissionsContext.Provider value={{ granted, isLoading: false }}>
              <AllPlatformsPage />
            </PermissionsContext.Provider>
          ),
        },
        { path: '/platforms/:platform/overview', element: <p>Platform screen</p> },
        { path: '/platforms/:platform/overview/:kind/:id', element: <p>Detail screen</p> },
      ],
      { initialPath: path, scope: scopeValue({ workspaceId: 'ws-1', brandId: 'brand-1' }) },
    )

  /** A KPI card by its name. */
  const kpiCard = async (name: string): Promise<HTMLElement> =>
    (await screen.findByRole('heading', { name, level: 3 })).closest('section')!

  it('shows the Brand figures with each platform’s part, for the last 30 days', async () => {
    renderPage()
    const views = await kpiCard('Views')
    expect(within(views).getByText('20.0K')).toBeInTheDocument()
    expect(within(views).getByText('42.5%')).toBeInTheDocument()
    expect(within(views).getByText('4,000')).toBeInTheDocument()
    expect(within(views).getByText('16.0K')).toBeInTheDocument()
    // A rate does not add up: each platform's own rate is shown.
    const rate = await kpiCard('Engagement rate')
    expect(within(rate).getByText('7.50%')).toBeInTheDocument()
    expect(within(rate).getByText('3.00%')).toBeInTheDocument()
    expect(within(rate).getByText('8.63%')).toBeInTheDocument()
    expect(within(await kpiCard('Net followers')).getByText('+75')).toBeInTheDocument()
    expect(Object.fromEntries(summaryQueries[0]!)).toEqual({ range: '30d', compare: 'previous' })
  })

  it('asks for the content details only once the summary is in', async () => {
    holdSummary = true
    renderPage()
    await waitFor(() => expect(requests).toEqual(['summary']))
    // The summary is still on its way: nothing else from the overview is asked.
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(requests).toEqual(['summary'])
    releaseSummary()
    await screen.findByText('Cold brew launch')
    expect(requests).toEqual(['summary', 'details'])
  })

  it('weighs each platform’s share of posts against what it brings', async () => {
    renderPage()
    const card = (await screen.findByRole('heading', { name: 'Performance by platform' })).closest(
      'section',
    )!
    const tiktok = within(card).getByRole('heading', { name: 'TikTok' }).closest('article')!
    expect(within(tiktok).getByText('30.0%')).toBeInTheDocument()
    expect(within(tiktok).getByText('80.0%')).toBeInTheDocument()
    expect(within(tiktok).getByText('2,667')).toBeInTheDocument()
    expect(within(tiktok).getByText('1 account connected')).toBeInTheDocument()
  })

  it('says what stands out, then adds the content tips', async () => {
    renderPage()
    expect(await screen.findByText('Views rose 42.5% on the previous period.')).toBeInTheDocument()
    expect(
      screen.getByText(
        'TikTok took 30.0% of the posts but brought 80.0% of the views. Consider giving it more content.',
      ),
    ).toBeInTheDocument()
    expect(screen.getByText('Facebook lost 15 followers in the period.')).toBeInTheDocument()
    expect(
      await screen.findByText(/^Best time across platforms: Thursday 18h–20h\.$/),
    ).toBeInTheDocument()
  })

  it('ranks every account and opens its platform screen on the same period', async () => {
    const { router } = renderPage('/all-platforms?range=7d')
    const table = await screen.findByRole('table', { name: 'Accounts ranked' })
    const rows = within(table).getAllByRole('row').slice(1)
    expect(rows.map((row) => within(row).getAllByText(/Cafe|Second/)[0]!.textContent)).toEqual([
      'Cafe TikTok',
      'Cafe Page',
      'Second Page',
    ])
    await userEvent.click(within(table).getByText('Cafe TikTok'))
    await screen.findByText('Platform screen')
    expect(router.state.location.pathname).toBe('/platforms/tiktok/overview')
    expect(Object.fromEntries(new URLSearchParams(router.state.location.search))).toMatchObject({
      accountId: 'tt-1',
      range: '7d',
    })
  })

  it('lists top content of every platform, each opening its own detail screen', async () => {
    const { router } = renderPage()
    const video = await screen.findByText('Cold brew launch')
    expect(screen.getByText('Menu photos')).toBeInTheDocument()
    await userEvent.click(video)
    await screen.findByText('Detail screen')
    expect(router.state.location.pathname).toBe('/platforms/tiktok/overview/videos/video-9')
  })

  it('shows the posting times and formats of every platform', async () => {
    renderPage()
    expect(await screen.findByText('Best: Thursday 18h–20h')).toBeInTheDocument()
    expect(screen.getByText('Facebook: Monday 08h–10h')).toBeInTheDocument()
    const formats = screen
      .getByRole('heading', { name: 'Performance by format' })
      .closest('section')!
    expect(within(formats).getByText('Reels')).toBeInTheDocument()
    expect(within(formats).getByText('6 posts')).toBeInTheDocument()
  })

  it('warns about accounts whose figures cannot be trusted', async () => {
    summaryBody.connections[2] = {
      ...summaryBody.connections[2]!,
      health: 'reconnect_required',
      sync: 'paused',
    }
    summaryBody.dataSince.tiktok = '2026-11-15'
    renderPage()
    expect(await screen.findByText('1 account needs attention')).toBeInTheDocument()
    expect(screen.getByText(/Figures of Cafe TikTok may be out of date/)).toBeInTheDocument()
    expect(screen.getByText('Needs reconnecting')).toBeInTheDocument()
    expect(screen.getByText(/^TikTok figures start on/)).toBeInTheDocument()
  })

  it('shows the plan ahead with its empty days', async () => {
    renderPage()
    expect(await screen.findByText('9 days with nothing scheduled')).toBeInTheDocument()
    expect(screen.getByText('Next 14 days')).toBeInTheDocument()
  })

  it('keeps the summary on screen when the details fail, and retries them', async () => {
    detailsStatus = 500
    renderPage()
    await kpiCard('Views')
    const retry = await screen.findByRole('button', { name: 'Retry' })
    detailsStatus = 200
    await userEvent.click(retry)
    expect(await screen.findByText('Cold brew launch')).toBeInTheDocument()
  })

  it('explains a failed summary and tries again', async () => {
    summaryStatus = 500
    renderPage()
    const retry = await screen.findByRole('button', { name: 'Retry' })
    expect(requests).toEqual(['summary'])
    summaryStatus = 200
    await userEvent.click(retry)
    await kpiCard('Views')
  })

  it('shows only publishing to someone who may not see analytics', async () => {
    renderPage(undefined, [])
    expect(
      await screen.findByText('You do not have access to analytics for this brand.'),
    ).toBeInTheDocument()
    expect(await screen.findByText('Published via SocialOps')).toBeInTheDocument()
    expect(requests).toEqual([])
  })

  it('still draws with an API from before Instagram, which sends nothing for it', async () => {
    const without = <T extends object>(value: T): T => {
      const copy = { ...value } as Record<string, unknown>
      delete copy.instagram
      delete copy.instagramAvailable
      return copy as T
    }
    counts = without(counts)
    summaryBody.trend.views = without(summaryBody.trend.views)
    summaryBody.trend.engagements = without(summaryBody.trend.engagements)
    summaryBody.dataSince = without(summaryBody.dataSince)
    renderPage()
    expect(within(await kpiCard('Views')).getByText('20.0K')).toBeInTheDocument()
    expect(await screen.findByText('Cold brew launch')).toBeInTheDocument()
  })

  it('offers to connect a platform when none is', async () => {
    counts = { facebook: 0, instagram: 0, tiktok: 0, instagramAvailable: false }
    renderPage()
    expect(await screen.findByText('Connect a platform to get started')).toBeInTheDocument()
    expect(requests).toEqual([])
  })

  it('does not split figures or rank accounts for a Brand with one account', async () => {
    counts = { facebook: 1, instagram: 0, tiktok: 0, instagramAvailable: false }
    summaryBody.platforms[1] = { ...summaryBody.platforms[1]!, accounts: 0 }
    summaryBody.accounts = [summaryBody.accounts[0]!]
    summaryBody.connections = [summaryBody.connections[0]!]
    renderPage()
    const views = await kpiCard('Views')
    expect(within(views).queryByText('TikTok')).not.toBeInTheDocument()
    expect(screen.queryByRole('table', { name: 'Accounts ranked' })).not.toBeInTheDocument()
    expect(screen.getByText('Every account is connected and up to date.')).toBeInTheDocument()
  })
})
