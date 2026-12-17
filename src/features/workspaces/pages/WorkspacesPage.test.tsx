import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderRoutes, scopeValue } from '@/test/render'
import { server } from '@/test/server'
import type { WorkspaceDto } from '../api'
import WorkspacesPage from './WorkspacesPage'

const selectBrand = vi.fn<(workspaceId: string, brandId: string) => void>()
const setWorkspace = vi.fn<(workspaceId: string | null) => void>()

function renderPage() {
  return renderRoutes(
    [
      { path: '/account/workspaces', element: <WorkspacesPage /> },
      { path: '/', element: <p>Home</p> },
    ],
    {
      initialPath: '/account/workspaces',
      scope: scopeValue({ workspaceId: 'ws-1', brandId: 'b-1', selectBrand, setWorkspace }),
    },
  )
}

describe('WorkspacesPage', () => {
  let workspaces: WorkspaceDto[]

  beforeEach(() => {
    selectBrand.mockReset()
    setWorkspace.mockReset()
    workspaces = [
      { id: 'ws-1', name: 'North Agency', role: 'owner' },
      { id: 'ws-2', name: 'Client Team', role: 'viewer' },
    ]
    server.use(
      http.get('*/api/workspaces', () => HttpResponse.json({ data: workspaces })),
      http.get('*/api/workspaces/:id/brands', ({ params }) =>
        HttpResponse.json({ data: [{ id: `brand-of-${String(params.id)}`, name: 'Cafe' }] }),
      ),
      http.get('*/api/workspaces/:id/plan', () => new HttpResponse(null, { status: 404 })),
      http.delete('*/api/workspaces/:id', ({ params }) => {
        workspaces = workspaces.filter((item) => item.id !== params.id)
        return new HttpResponse(null, { status: 204 })
      }),
    )
  })

  it('marks the open Workspace and enters another', async () => {
    renderPage()
    const table = await screen.findByRole('table', { name: 'Workspaces' })
    expect(within(table).getAllByText('Open now')).toHaveLength(1)
    await userEvent.click(within(table).getByRole('button', { name: 'Client Team' }))
    expect(await screen.findByText('Home')).toBeInTheDocument()
    expect(selectBrand).toHaveBeenCalledWith('ws-2', 'brand-of-ws-2')
  })

  it('offers only what the role allows', async () => {
    renderPage()
    await userEvent.click(await screen.findByRole('button', { name: 'Actions for Client Team' }))
    expect(await screen.findByText('Open workspace')).toBeInTheDocument()
    expect(screen.queryByText('Rename')).not.toBeInTheDocument()
    expect(screen.queryByText('Delete workspace')).not.toBeInTheDocument()
  })

  it('deletes once the name is typed, then enters the next Workspace', async () => {
    renderPage()
    await userEvent.click(await screen.findByRole('button', { name: 'Actions for North Agency' }))
    await userEvent.click(await screen.findByText('Delete workspace'))
    const dialog = await screen.findByRole('dialog')
    const confirm = within(dialog).getByRole('button', { name: 'Delete workspace' })
    expect(confirm).toBeDisabled()
    await userEvent.type(within(dialog).getByRole('textbox'), 'North Agency')
    await userEvent.click(confirm)
    await waitFor(() => expect(selectBrand).toHaveBeenCalledWith('ws-2', 'brand-of-ws-2'))
    await waitFor(() => expect(screen.queryByText('North Agency')).not.toBeInTheDocument())
  })
})
