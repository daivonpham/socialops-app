import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { PermissionsContext } from '@/shared/permissions'
import { renderRoutes, scopeValue } from '@/test/render'
import { server } from '@/test/server'
import type {
  InstagramAccountDto,
  InstagramAccountOptionDto,
  InstagramDashboardDto,
  InstagramIntegrationDto,
} from '../api'
import InstagramPage from './InstagramPage'

const account = (id: string, extra: Partial<InstagramAccountDto> = {}): InstagramAccountDto => ({
  id,
  providerAccountId: `1784${id}`,
  name: `shop.${id}`,
  username: `shop.${id}`,
  status: 'CONNECTED',
  health: 'connected',
  issue: null,
  reconnectBy: null,
  canPublish: true,
  canReadInsights: true,
  canComment: true,
  connectedAt: '2026-11-01T00:00:00.000Z',
  sync: {
    status: 'idle',
    lastSyncedAt: '2026-12-21T08:00:00.000Z',
    historyStartAt: '2026-11-01T00:00:00.000Z',
    lastErrorCode: null,
  },
  ...extra,
})

const kpi = (value: number | null) => ({ value, previous: null, change: null, series: [value] })
const series = { current: [100], previous: [null] }
const dashboard: InstagramDashboardDto = {
  period: { since: '2026-12-21', until: '2026-12-21', days: 1, timeZone: 'Asia/Ho_Chi_Minh' },
  historyStartAt: '2026-11-01',
  kpis: {
    views: kpi(12_345),
    viewers: kpi(4_321),
    interactions: kpi(210),
    engagementRate: kpi(4.86),
    followers: kpi(1_570),
    netFollowers: kpi(null),
    posts: kpi(2),
    profileViews: kpi(null),
  },
  trend: { labels: ['2026-12-21'], views: series, viewers: series, interactions: series },
  interactions: { likes: 150, comments: 20, saves: 30, shares: 10 },
  postingTimes: { cells: [], best: null },
  formats: [],
  accounts: [],
  followers: { labels: [], net: [], totals: [], total: null },
  topPosts: { views: [], viewers: [], interactions: [], engagementRate: [] },
} as unknown as InstagramDashboardDto

describe('InstagramPage', () => {
  let integration: InstagramIntegrationDto
  let integrationStatus: number
  let options: InstagramAccountOptionDto[]
  const selected: unknown[] = []

  beforeEach(() => {
    selected.length = 0
    integrationStatus = 200
    options = []
    integration = {
      available: true,
      state: 'connected',
      accounts: [account('a')],
      publishingEnabled: true,
    }
    server.use(
      http.get('*/api/workspaces/:workspaceId/plan', () => HttpResponse.json({ data: null })),
      http.get('*/api/brands/:brandId/instagram', () =>
        HttpResponse.json(
          integrationStatus === 200
            ? { data: integration }
            : { error: { code: 'INTERNAL_ERROR', message: 'x' } },
          { status: integrationStatus },
        ),
      ),
      http.get('*/api/brands/:brandId/instagram/dashboard', () =>
        HttpResponse.json({ data: dashboard }),
      ),
      http.get('*/api/brands/:brandId/social-accounts/instagram/connections/:id/accounts', () =>
        HttpResponse.json({ data: options }),
      ),
      http.post('*/api/brands/:brandId/social-accounts/instagram/select', async ({ request }) => {
        selected.push(await request.json())
        return HttpResponse.json({ data: integration })
      }),
    )
  })

  const renderPage = (path = '/') =>
    renderRoutes(
      [
        {
          path: '/',
          element: (
            <PermissionsContext.Provider value={{ granted: ['channels.manage'], isLoading: false }}>
              <InstagramPage />
            </PermissionsContext.Provider>
          ),
        },
      ],
      { initialPath: path, scope: scopeValue({ workspaceId: 'ws-1', brandId: 'brand-1' }) },
    )

  it('says so while Instagram is not open to the Workspace', async () => {
    integration = { ...integration, available: false, state: 'disconnected', accounts: [] }
    renderPage()
    expect(await screen.findByText('Instagram is not open yet')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Connect Instagram' })).toBeNull()
  })

  it('offers to try again when it cannot load', async () => {
    integrationStatus = 500
    renderPage()
    expect(await screen.findByText('Instagram could not be loaded.')).toBeInTheDocument()
    integrationStatus = 200
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('heading', { name: 'Instagram' })).toBeInTheDocument()
  })

  it('shows the figures, and a dash for those Instagram did not give [R12]', async () => {
    renderPage()
    expect((await screen.findAllByText('Views')).length).toBeGreaterThan(0)
    expect(screen.getAllByText('—').length).toBeGreaterThan(0)
  })

  const finishLogin = (data: object) =>
    act(() => {
      window.dispatchEvent(
        new MessageEvent('message', {
          origin: window.location.origin,
          data: { type: 'socialops.instagram.oauth', brandId: 'brand-1', ...data },
        }),
      )
    })

  it('opens the login straight away', async () => {
    const started = vi.fn()
    const popup = { location: { href: '' }, close: vi.fn() }
    const open = vi.spyOn(window, 'open').mockReturnValue(popup as unknown as Window)
    server.use(
      http.post('*/api/brands/:brandId/social-accounts/instagram/connect', () => {
        started()
        return HttpResponse.json({ data: { authorizationUrl: 'https://login.example.test/' } })
      }),
    )
    integration = { ...integration, state: 'disconnected', accounts: [] }
    renderPage()
    await userEvent.click(await screen.findByRole('button', { name: /Connect Instagram/ }))
    await waitFor(() => expect(popup.location.href).toBe('https://login.example.test/'))
    expect(started).toHaveBeenCalledTimes(1)
    open.mockRestore()
  })

  it('chooses accounts after a login, and explains those it cannot connect', async () => {
    options = [
      { state: 'available', accountId: 'x', username: 'one' },
      { state: 'not_professional', accountId: 'z', username: 'three' },
    ]
    renderPage()
    await screen.findByRole('heading', { name: 'Instagram' })
    finishLogin({ connectionId: 'c-1' })
    const dialog = await screen.findByRole('dialog', { name: /Choose Instagram accounts/ })
    expect(await within(dialog).findByText('Personal account')).toBeInTheDocument()
    expect(within(dialog).getByText('Cannot connect an account?')).toBeInTheDocument()
    expect(within(dialog).getByRole('checkbox', { name: /three/ })).toBeDisabled()
    await userEvent.click(within(dialog).getByRole('checkbox', { name: /@one/ }))
    await userEvent.click(within(dialog).getByRole('button', { name: 'Connect selected' }))
    await waitFor(() => expect(selected).toEqual([{ connectionId: 'c-1', accountIds: ['x'] }]))
  })

  it('asks for nothing more when the only account is connected by itself', async () => {
    renderPage()
    await screen.findByRole('heading', { name: 'Instagram' })
    finishLogin({ connectionId: 'c-1', autoConnected: true })
    expect(await screen.findByText('Instagram account connected.')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('tells a cancelled login from a failed one', async () => {
    renderPage()
    await screen.findByRole('heading', { name: 'Instagram' })
    finishLogin({ error: 'INSTAGRAM_OAUTH_CANCELLED' })
    expect(await screen.findByText('The Instagram connection was cancelled.')).toBeInTheDocument()
    finishLogin({ error: 'INSTAGRAM_OAUTH_FAILED' })
    expect(
      await screen.findByText('Instagram could not be connected. Try again.'),
    ).toBeInTheDocument()
  })

  it('names the account that needs a new login', async () => {
    integration.accounts = [account('a', { health: 'reconnect_required' })]
    renderPage()
    expect(await screen.findByText('1 Instagram account needs attention')).toBeInTheDocument()
  })

  describe('an account that may not comment [R19]', () => {
    const reconnectFrom = async (after: InstagramAccountDto) => {
      const started = vi.fn()
      vi.spyOn(window, 'open').mockReturnValue({
        location: { href: '' },
        close: vi.fn(),
      } as unknown as Window)
      integration.accounts = [account('a', { canComment: false })]
      server.use(
        http.post('*/api/brands/:brandId/instagram/accounts/:id/reconnect', () => {
          integration = { ...integration, accounts: [after] }
          return HttpResponse.json({ data: integration })
        }),
        http.get('*/api/brands/:brandId/social-accounts/instagram/connect', () => {
          started()
          return HttpResponse.json({ data: { authorizationUrl: 'https://meta.test/login' } })
        }),
        http.post('*/api/brands/:brandId/social-accounts/instagram/connect', () => {
          started()
          return HttpResponse.json({ data: { authorizationUrl: 'https://meta.test/login' } })
        }),
      )
      renderPage()
      await userEvent.click(await screen.findByRole('button', { name: /Manage/ }))
      expect(await screen.findByText(/permission to comment is missing/)).toBeInTheDocument()
      await userEvent.click(screen.getByRole('button', { name: /Reconnect/ }))
      return started
    }

    it('gets the permission the login already has, without logging in', async () => {
      const started = await reconnectFrom(account('a'))
      await waitFor(() => expect(screen.queryByText(/permission to comment is missing/)).toBeNull())
      expect(started).not.toHaveBeenCalled()
    })

    it('logs in again when the login never had it', async () => {
      const started = await reconnectFrom(account('a', { canComment: false }))
      await waitFor(() => expect(started).toHaveBeenCalled())
    })
  })
})
