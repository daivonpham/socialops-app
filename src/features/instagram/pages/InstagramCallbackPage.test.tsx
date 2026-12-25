import { screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderRoutes, scopeValue } from '@/test/render'
import { INSTAGRAM_ROUTES } from '../config/instagram.routes'
import InstagramCallbackPage from './InstagramCallbackPage'

describe('InstagramCallbackPage [R10]', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    Object.defineProperty(window, 'opener', { value: null, configurable: true })
  })

  const show = (query: string) =>
    renderRoutes(
      [
        { path: '/auth/instagram/callback', element: <InstagramCallbackPage /> },
        { path: INSTAGRAM_ROUTES.OVERVIEW, element: <p>Instagram screen</p> },
      ],
      {
        initialPath: `/auth/instagram/callback?${query}`,
        scope: scopeValue({ workspaceId: 'ws-1', brandId: 'brand-1' }),
      },
    )

  it('hands the result to the screen that opened it, and closes', async () => {
    const postMessage = vi.fn()
    Object.defineProperty(window, 'opener', { value: { postMessage }, configurable: true })
    const close = vi.spyOn(window, 'close').mockImplementation(() => undefined)
    show('brandId=brand-1&connectionId=c-1&autoConnected=false&restoredAccounts=2')
    await waitFor(() => expect(close).toHaveBeenCalled())
    expect(postMessage).toHaveBeenCalledWith(
      {
        type: 'socialops.instagram.oauth',
        brandId: 'brand-1',
        connectionId: 'c-1',
        autoConnected: false,
        restoredAccounts: 2,
        error: null,
      },
      window.location.origin,
    )
  })

  it('goes to the Instagram screen by itself without a popup', async () => {
    show('brandId=brand-1&connectionId=c-1&autoConnected=false')
    expect(await screen.findByText('Instagram screen')).toBeInTheDocument()
  })

  it('offers the way back when the login failed', async () => {
    show('error=INSTAGRAM_OAUTH_FAILED')
    expect(await screen.findByRole('button', { name: 'Back to Instagram' })).toBeInTheDocument()
  })
})
