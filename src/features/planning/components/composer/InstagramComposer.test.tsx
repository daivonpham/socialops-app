import { useState } from 'react'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it } from 'vitest'
import { renderRoutes, scopeValue } from '@/test/render'
import { server } from '@/test/server'
import type { InstagramPostCheck } from '../../api'
import { createComposerDraft, type PlanningComposerDraft } from '../../model'
import { PlanningPostEditor } from './PlanningPostEditor'
import { useInstagramCheck } from './useInstagramCheck'

const account = { id: 'ig-1', name: 'Shop', platform: 'instagram' as const }
const picture = { id: 'm-1', type: 'image' as const, url: '/m-1.jpg', name: 'tall.jpg' }

function Harness({ initial }: { initial: PlanningComposerDraft }) {
  const [draft, setDraft] = useState(initial)
  const check = useInstagramCheck('brand-1', draft)
  return (
    <>
      <PlanningPostEditor
        draft={draft}
        accounts={[account]}
        setDraft={setDraft}
        instagramCheck={check}
      />
      <output data-testid="state">
        {JSON.stringify({
          type: draft.postType,
          media: draft.media.map((item) => item.id),
          settings: draft.platformSettings,
          blocked: check.blocked,
        })}
      </output>
    </>
  )
}

const state = () =>
  JSON.parse(screen.getByTestId('state').textContent!) as {
    type: string
    media: string[]
    settings: Record<string, unknown>
    blocked: boolean
  }

describe('composing an Instagram post', () => {
  let check: InstagramPostCheck
  const crops: unknown[] = []

  beforeEach(() => {
    crops.length = 0
    check = { problems: [], warnings: [], media: [] }
    server.use(
      http.get('*/api/brands/:brandId/instagram/publishing-limit', () =>
        HttpResponse.json({ data: [{ accountId: 'ig-1', used: 3, total: 100 }] }),
      ),
      http.post('*/api/brands/:brandId/planning/instagram/check', async ({ request }) => {
        const { mediaIds } = (await request.json()) as { mediaIds: string[] }
        return HttpResponse.json({
          data: {
            ...check,
            problems: check.problems.filter((item) => mediaIds.includes(item.mediaId!)),
          },
        })
      }),
      http.post(
        '*/api/brands/:brandId/planning/media/:mediaId/crop',
        async ({ request, params }) => {
          crops.push({ id: params.mediaId, ...((await request.json()) as object) })
          return HttpResponse.json({
            data: { id: 'm-2', type: 'image', url: '/m-2.jpg', name: 'cut.jpg' },
          })
        },
      ),
    )
  })

  const renderEditor = (overrides: Partial<PlanningComposerDraft> = {}) =>
    renderRoutes(
      [
        {
          path: '/',
          element: (
            <Harness
              initial={{
                ...createComposerDraft('instagram'),
                targetIds: ['ig-1'],
                ...overrides,
              }}
            />
          ),
        },
      ],
      { scope: scopeValue({ workspaceId: 'ws-1', brandId: 'brand-1' }) },
    )

  it('shows the posts left today, and has no link', async () => {
    renderEditor()
    expect(await screen.findByText('3/100 posts used in 24 hours')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Link URL' })).toBeNull()
    expect(screen.getByText('0/30 hashtags')).toBeInTheDocument()
    expect(state().blocked).toBe(false)
  })

  it('takes a first comment, except under a Story [R18]', async () => {
    const view = renderEditor()
    await userEvent.click(await screen.findByRole('button', { name: 'Add a first comment' }))
    await userEvent.type(screen.getByRole('textbox', { name: 'First comment' }), 'Link')
    expect(screen.getByRole('textbox', { name: 'First comment' })).toHaveValue('Link')
    view.unmount()
    renderEditor({ postType: 'instagram_story' })
    expect(await screen.findByText('3/100 posts used in 24 hours')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Add a first comment' })).toBeNull()
  })

  it('names what is wrong on the file, and a crop puts a new file in its place [R7]', async () => {
    check.problems = [
      {
        code: 'INSTAGRAM_ASPECT_RATIO',
        mediaId: 'm-1',
        actual: '1080x1920',
        limit: '4:5 – 1.91:1',
      },
    ]
    renderEditor({ media: [picture] })
    expect(await screen.findByText(/This file: 1080x1920/)).toBeInTheDocument()
    expect(state().blocked).toBe(true)

    await userEvent.click(screen.getByRole('button', { name: 'Crop photo' }))
    const dialog = await screen.findByRole('dialog', { name: 'Crop photo for Instagram' })
    await userEvent.click(within(dialog).getByRole('radio', { name: '1:1' }))
    await userEvent.click(within(dialog).getByRole('button', { name: 'Use the cropped photo' }))
    await waitFor(() => expect(state().media).toEqual(['m-2']))
    expect(crops).toEqual([{ id: 'm-1', ratio: '1:1' }])
    await waitFor(() => expect(state().blocked).toBe(false))
  })

  it('offers Reels for a single video and takes the video along', async () => {
    renderEditor({ media: [{ ...picture, id: 'v-1', type: 'video', name: 'clip.mp4' }] })
    await userEvent.click(await screen.findByRole('button', { name: 'Switch to Reel' }))
    expect(state()).toMatchObject({ type: 'instagram_reel', media: ['v-1'] })
    const share = screen.getByRole('checkbox', { name: /Also show on the feed/ })
    expect(share).toBeChecked()
    await userEvent.click(share)
    expect(state().settings.shareToFeed).toBe(false)
  })

  it('keeps the AI label on when a file was made with AI [R8]', async () => {
    check.media = [{ id: 'm-1', width: 1080, height: 1080, durationMs: null, aiMade: true }]
    renderEditor({ media: [picture] })
    const label = screen.getByRole('checkbox', { name: /Made with AI/ })
    await waitFor(() => expect(label).toBeChecked())
    expect(label).toBeDisabled()
  })

  it('stops a caption with too many hashtags', () => {
    renderEditor({ caption: '#a '.repeat(31), media: [picture] })
    expect(screen.getByText('31/30 hashtags')).toHaveClass('text-error-700')
    expect(state().blocked).toBe(true)
  })
})
