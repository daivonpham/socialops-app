import { screen, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { describe, expect, it, vi } from 'vitest'
import { renderRoutes, scopeValue } from '@/test/render'
import { server } from '@/test/server'
import FacebookCallbackPage from './FacebookCallbackPage'

const here = <p>arrived</p>

function comeBack(query: string) {
  const asked = vi.fn()
  server.use(
    http.get('*/connections/:id/pages', () => {
      asked()
      return HttpResponse.json({
        data: [{ id: 'p1', name: 'Page one', tasks: [], isConnected: false }],
      })
    }),
  )
  const { router } = renderRoutes(
    [
      { path: '/callback', element: <FacebookCallbackPage /> },
      { path: '*', element: here },
    ],
    {
      initialPath: `/callback?${query}`,
      scope: scopeValue({ workspaceId: 'w' }),
    },
  )
  return { router, asked }
}

describe('coming back from the Facebook login', () => {
  it('lets the Pages be chosen', async () => {
    const { router, asked } = comeBack('brandId=b&connectionId=c')
    expect(await screen.findByText('Page one')).toBeInTheDocument()
    expect(asked).toHaveBeenCalled()
    expect(router.state.location.pathname).toBe('/callback')
  })

  it('stays to explain a login that failed', async () => {
    const { router, asked } = comeBack('brandId=b&error=access_denied')
    await waitFor(() => expect(screen.getAllByRole('button').length).toBeGreaterThan(0))
    expect(router.state.location.pathname).toBe('/callback')
    expect(asked).not.toHaveBeenCalled()
  })
})
