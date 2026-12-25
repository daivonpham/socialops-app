import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { PermissionsContext } from '@/shared/permissions'
import { renderRoutes } from '@/test/render'
import { server } from '@/test/server'
import type { PlanningContent, PlanningPlatform } from '../api/types'
import { PlanningPostModal } from './PlanningPostDrawer'

function published(platform: PlanningPlatform, names: string[]): PlanningContent {
  const targets = names.map((name, index) => ({ id: `account-${index}`, name }))
  return {
    id: 'content-1',
    version: 1,
    caption: 'Hello',
    mediaType: 'image',
    platform,
    targets,
    publications: targets.map((target, index) => ({
      id: `publication-${index}`,
      socialAccountId: target.id,
      target,
      status: 'published' as const,
      externalPostUrl: `https://www.example.test/p/${index}/`,
    })),
    status: 'published',
    approvalStatus: 'none',
    createdAt: '2026-12-20T00:00:00.000Z',
    createdBy: 'Someone',
  }
}

describe('deleting a published post [R17]', () => {
  beforeEach(() => {
    // jsdom lays nothing out, so it has no scrolling.
    Element.prototype.scrollTo = () => {}
    server.use(http.get('*', () => HttpResponse.json({ data: [] })))
  })

  function show(content: PlanningContent, initialAction?: 'delete') {
    const onDeletePublished = vi.fn(() => Promise.resolve())
    const none = () => {}
    const later = () => Promise.resolve()
    renderRoutes([
      {
        path: '/',
        element: (
          <PermissionsContext.Provider
            value={{
              granted: ['publishing.publish', 'publishing.publish_direct'],
              isLoading: false,
            }}
          >
            <PlanningPostModal
              content={content}
              initialAction={initialAction}
              onClose={none}
              onEdit={none}
              onCancelContent={later}
              onRetryPublication={none}
              onRetryFailed={none}
              onRecheck={none}
              onDeleteAll={later}
              retryResults={[]}
              reconciling={false}
              onOpenPublishedEditor={none}
              onDeletePublished={onDeletePublished}
              onDiscardUnknown={later}
              onRetryEdit={none}
              onDismissEdit={none}
            />
          </PermissionsContext.Provider>
        ),
      },
    ])
    return onDeletePublished
  }

  it('sends people to Instagram and asks the API nothing', async () => {
    const onDeletePublished = show(published('instagram', ['@cafe']))
    await userEvent.click(await screen.findByRole('button', { name: /Delete post/ }))
    expect(await screen.findByText('Delete this post in Instagram')).toBeInTheDocument()
    expect(screen.getByText('Open the post as @cafe.')).toBeInTheDocument()
    expect(onDeletePublished).not.toHaveBeenCalled()
  })

  it('names the account whose post was chosen when there are several', async () => {
    const onDeletePublished = show(published('instagram', ['@cafe', '@bakery']))
    const buttons = await screen.findAllByRole('button', { name: /Delete post/ })
    expect(buttons).toHaveLength(2)
    await userEvent.click(buttons[1])
    expect(await screen.findByText('Open the post as @bakery.')).toBeInTheDocument()
    expect(onDeletePublished).not.toHaveBeenCalled()
  })

  it('shows the same notice when Delete was chosen from the calendar', async () => {
    show(published('instagram', ['@cafe']), 'delete')
    expect(await screen.findByText('Delete this post in Instagram')).toBeInTheDocument()
  })

  it('still deletes a Facebook post from SocialOps', async () => {
    const onDeletePublished = show(published('facebook', ['Cafe']), 'delete')
    const buttons = await screen.findAllByRole('button', { name: /Delete/ })
    expect(screen.queryByText('Delete this post in Instagram')).not.toBeInTheDocument()
    await userEvent.click(buttons[buttons.length - 1])
    expect(onDeletePublished).toHaveBeenCalledWith('publication-0')
  })
})
