import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { renderRoutes, scopeValue } from '@/test/render'
import { server } from '@/test/server'
import type { MyPlan, PaymentOffers, PlanOption, PlanWorkspaceItem, WorkspacePlan } from './api'
import { PlanLimitModal } from './components/PlanLimitModal'
import { PlanNotice } from './components/PlanNotice'
import type { PlanNeed } from './model/plan'
import PlanPage from './pages/PlanPage'

const free: PlanOption = {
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
}
const pro: PlanOption = {
  ...free,
  id: 'pro',
  name: 'Pro',
  priceVnd: 399000,
  priceUsd: 19,
  aiMonthlyCredits: 400,
  maxBrands: 3,
  maxChannels: 10,
  maxMembers: 5,
  reportExport: true,
}
const channel = (id: string, kept: boolean) => ({
  id,
  name: `Page ${id}`,
  provider: 'facebook' as const,
  kept,
})
const ITEMS: PlanWorkspaceItem[] = [
  {
    id: 'w1',
    name: 'Studio',
    kept: true,
    brands: [
      {
        id: 'b1',
        name: 'Cafe',
        kept: true,
        channels: [
          channel('c1', true),
          channel('c2', true),
          channel('c3', true),
          channel('c4', false),
        ],
      },
    ],
  },
]

function mockApi(mine: Partial<MyPlan> = {}, workspace: Partial<WorkspacePlan> = {}) {
  server.use(
    http.get('*/api/plans', () => HttpResponse.json({ data: [free, pro] })),
    http.get('*/api/plans/mine', () =>
      HttpResponse.json({
        data: {
          plan: free,
          usage: { workspaces: 1, brands: 1, channels: 2, members: 1, credits: 12 },
          paidUntil: null,
          creditsResetAt: '2026-12-31T17:00:00.000Z',
          state: 'ok',
          enforceAt: null,
          ...mine,
        } satisfies MyPlan,
      }),
    ),
    http.get('*/api/payments/offers', () =>
      HttpResponse.json({
        data: {
          open: false,
          openOrderId: null,
          renewFrom: null,
          quotes: [],
        } satisfies PaymentOffers,
      }),
    ),
    http.get('*/api/plans/mine/items', () => HttpResponse.json({ data: ITEMS })),
    http.get('*/api/workspaces/ws-1/plan', () =>
      HttpResponse.json({
        data: {
          planName: 'Free',
          isOwner: true,
          reportExport: false,
          workspaceLocked: false,
          lockedBrandIds: [],
          lockedChannelIds: [],
          ...workspace,
        } satisfies WorkspacePlan,
      }),
    ),
  )
}

const scope = scopeValue({ workspaceId: 'ws-1', brandId: 'b1' })

describe('PlanLimitModal', () => {
  const open = (need: PlanNeed) =>
    renderRoutes([{ path: '/', element: <PlanLimitModal need={need} open onClose={() => {}} /> }], {
      scope,
    })

  it('says what is used and which plan allows more', async () => {
    mockApi()
    open('brands')
    expect(await screen.findByText('The Free plan allows 1; you use 1.')).toBeInTheDocument()
    expect(await screen.findByText('The Pro plan allows 3.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'See plans' })).toBeInTheDocument()
  })

  it('sends other members to the Owner', async () => {
    mockApi({}, { isOwner: false })
    open('reportExport')
    expect(await screen.findByText('Ask the Workspace’s Owner to upgrade.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'See plans' })).not.toBeInTheDocument()
  })
})

describe('PlanNotice', () => {
  it('stays away while the Owner still has time to choose, and warns once something is locked', async () => {
    mockApi({ state: 'grace', enforceAt: '2026-12-24T03:00:00.000Z' })
    const { unmount } = renderRoutes([{ path: '/', element: <PlanNotice /> }], { scope })
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument())
    expect(screen.queryByText(/Choose what to keep/)).not.toBeInTheDocument()
    unmount()
    mockApi({ state: 'locked' })
    renderRoutes([{ path: '/', element: <PlanNotice /> }], { scope })
    expect(await screen.findByText(/locked/)).toBeInTheDocument()
  })

  it('closes, leaving no empty band above the page', async () => {
    mockApi({ state: 'locked' })
    const { container } = renderRoutes([{ path: '/', element: <PlanNotice /> }], { scope })
    await userEvent.click(await screen.findByRole('button', { name: 'Close notice' }))
    expect(screen.queryByText(/locked/)).not.toBeInTheDocument()
    expect(container.querySelector('.empty\\:hidden')).toBeEmptyDOMElement()
  })

  it('tells a member that the Brand is locked', async () => {
    mockApi({}, { isOwner: false, lockedBrandIds: ['b1'] })
    renderRoutes([{ path: '/', element: <PlanNotice /> }], { scope })
    expect(await screen.findByText(/This Brand is locked/)).toBeInTheDocument()
  })
})

describe('PlanPage', () => {
  const open = () => renderRoutes([{ path: '/', element: <PlanPage /> }], { scope })

  it('shows the plan in use and compares it with the others', async () => {
    mockApi()
    open()
    expect(await screen.findByRole('heading', { name: 'Free plan' })).toBeInTheDocument()
    const other = await screen.findByRole('region', { name: 'Pro plan' })
    expect(within(other).getByText('$19')).toBeInTheDocument()
    expect(within(other).getByRole('button', { name: 'Upgrade: Pro' })).toBeInTheDocument()
    const current = screen.getByRole('region', { name: 'Free plan' })
    expect(within(current).queryByRole('button')).not.toBeInTheDocument()
    expect(screen.queryByText('Choose what to keep')).not.toBeInTheDocument()
  })

  it('lets the Owner swap a channel, and refuses more than the plan allows', async () => {
    mockApi({
      state: 'grace',
      enforceAt: '2026-12-24T03:00:00.000Z',
      usage: { workspaces: 1, brands: 1, channels: 4, members: 1, credits: 0 },
    })
    let sent: unknown
    server.use(
      http.put('*/api/plans/mine/keep', async ({ request }) => {
        sent = await request.json()
        return HttpResponse.json({ data: ITEMS })
      }),
    )
    open()
    const user = userEvent.setup()
    const save = await screen.findByRole('button', { name: 'Save choice' })
    expect(save).toBeDisabled()
    await user.click(screen.getByRole('checkbox', { name: 'Page c4' }))
    expect(screen.getByText('Untick some items to fit the plan.')).toBeInTheDocument()
    expect(save).toBeDisabled()
    await user.click(screen.getByRole('checkbox', { name: 'Page c1' }))
    await user.click(save)
    await waitFor(() =>
      expect(sent).toEqual({
        workspaceIds: ['w1'],
        brandIds: ['b1'],
        channelIds: ['c2', 'c3', 'c4'],
      }),
    )
  })

  it('shows what is locked once the time is over, with nothing to tick', async () => {
    mockApi({ state: 'locked', enforceAt: '2026-12-01T03:00:00.000Z' })
    open()
    expect(await screen.findByText('Page c4')).toBeInTheDocument()
    expect(screen.getAllByText('Locked')).toHaveLength(1)
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument()
  })

  it('offers to try again when the plan cannot be loaded', async () => {
    mockApi()
    server.use(http.get('*/api/plans/mine', () => new HttpResponse(null, { status: 500 })))
    open()
    expect(await screen.findByText('Your plan could not be loaded.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Try again/ })).toBeInTheDocument()
  })
})
