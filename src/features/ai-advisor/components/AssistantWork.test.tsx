import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderRoutes } from '@/test/render'
import { server } from '@/test/server'
import { i18n } from '@/shared/i18n'
import type { AiAvailability, AiConversation, AiGeneration } from '@/features/ai-content'
import type { AdvisorAvailability } from '../api'
import { AiAdvisorProvider } from './AdvisorProvider'
import { AssistantLauncher } from './AssistantLauncher'

// The real preview is antd's, loaded lazily; a plain stand-in keeps these tests quick.
vi.mock('@/shared/components/ant/Image', () => ({
  Image: ({ src, alt }: { src?: string; alt: string }) => <img src={src} alt={alt} />,
  ImagePreviewGroup: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}))

const AVAILABLE: AiAvailability = {
  enabled: true,
  canGenerate: true,
  canPublishDirect: true,
  canManageChannels: true,
  pages: [
    { id: 'page-a', name: 'Page A', platform: 'facebook' },
    { id: 'page-b', name: 'Page B', platform: 'facebook' },
  ],
  unpostablePages: [],
  hasProfile: true,
  needsOnboarding: false,
  historyDays: 30,
  creditsRemaining: null,
  creditsTotal: null,
  creditsResetAt: '2026-12-01T00:00:00.000Z',
}
const CHAT_KEY = 'socialops.advisor-chat.user-1.brand-1'
const MODE_KEY = 'socialops.assistant-mode.user-1'
const ADVISOR: AdvisorAvailability = {
  enabled: true,
  canRead: true,
  webSearch: false,
  creditsRemaining: null,
  creditsTotal: null,
  creditsResetAt: null,
  readCredits: 1,
  searchCredits: 1,
  freeLeftToday: 50,
  historyDays: 30,
}

const turn = (overrides: Partial<AiGeneration> = {}): AiGeneration => ({
  id: 'gen-1',
  conversationId: 'conv-1',
  kind: 'new',
  createdAt: '2026-11-07T08:00:00.000Z',
  finishedAt: '2026-11-07T08:02:22.000Z',
  brief: { topic: 'New cold brew' },
  templateKey: null,
  socialAccountIds: ['page-a'],
  platform: 'facebook',
  autoSubmit: false,
  attachments: [],
  frames: [],
  feedback: null,
  suggestion: {
    captions: { 'page-a': 'Cold brew is here', 'page-b': 'Cold brew for B' },
    images: [
      {
        id: 'img-1',
        type: 'image',
        name: 'ai-1',
        url: 'https://files.test/ai-1',
        fromCustomer: false,
      },
    ],
  },
  status: 'succeeded',
  phase: null,
  imageAction: 'generate',
  unreadableFiles: [],
  usedBestPosts: false,
  contentId: null,
  errorCode: null,
  imageErrorCode: null,
  partial: null,
  reply: null,
  missingImages: 0,
  videoErrorCode: null,
  missingVideos: 0,
  ...overrides,
})

const chat = (turns: AiGeneration[]): AiConversation => ({
  id: 'conv-1',
  title: 'New cold brew',
  lastActivityAt: '2026-11-07T08:00:00.000Z',
  pending: false,
  pinnedAt: null,
  turns,
})

function mockApi(availability: Partial<AiAvailability> = {}, conversation?: () => AiConversation) {
  server.use(
    // The assistant's chat (`AI_UNIFIED_ASSISTANT_PLAN.md`): its list and title, with no question
    // asked in these chats.
    http.get('*/brands/brand-1/ai/advisor/availability', () =>
      HttpResponse.json({ data: ADVISOR }),
    ),
    http.get('*/brands/brand-1/ai/advisor/conversations', () =>
      HttpResponse.json({
        data: [
          {
            id: 'conv-1',
            title: 'New cold brew',
            lastActivityAt: '2026-11-07T08:00:00.000Z',
            pending: false,
            pinnedAt: null,
            modes: ['work'],
          },
        ],
      }),
    ),
    http.get('*/brands/brand-1/ai/advisor/conversations/:id', ({ params }) =>
      HttpResponse.json({
        data: {
          id: String(params.id),
          title: 'New cold brew',
          lastActivityAt: '2026-11-07T08:00:00.000Z',
          pending: false,
          pinnedAt: null,
          turns: [],
          contentTurns: [],
          fullness: 0,
        },
      }),
    ),
    http.get('*/brands/brand-1/ai/availability', () =>
      HttpResponse.json({ data: { ...AVAILABLE, ...availability } }),
    ),
    http.get('*/brands/brand-1/ai/templates', () => HttpResponse.json({ data: [] })),
    http.get('*/brands/brand-1/ai/conversations', () =>
      HttpResponse.json({
        data: [
          {
            id: 'conv-1',
            title: 'New cold brew',
            lastActivityAt: '2026-11-07T08:00:00.000Z',
            pending: false,
          },
        ],
      }),
    ),
    ...(conversation
      ? [
          http.get('*/brands/brand-1/ai/conversations/conv-1', () =>
            HttpResponse.json({ data: conversation() }),
          ),
        ]
      : []),
  )
}

function renderButton(platform: 'facebook' | 'tiktok' = 'facebook') {
  const onOpenContent = vi.fn()
  const onCreated = vi.fn()
  const onUseSuggestion = vi.fn()
  renderRoutes([
    {
      path: '/',
      element: (
        <AiAdvisorProvider
          brandId="brand-1"
          platform={platform}
          onAppLink={vi.fn()}
          onOpenContent={onOpenContent}
          onUseSuggestion={onUseSuggestion}
          onCreated={onCreated}
        >
          <AssistantLauncher />
        </AiAdvisorProvider>
      ),
    },
  ])
  const user = userEvent.setup()
  return { onOpenContent, onCreated, onUseSuggestion, user }
}

async function openDialog(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole('button', { name: 'AI assistant' }))
  return screen.findByRole('region', { name: 'Advisor' })
}

/** Opens the account list over the composer and ticks a Page. */
async function pickPage(user: ReturnType<typeof userEvent.setup>, name: string) {
  // The first-post steps offer it too; the composer's own button comes last.
  const buttons = await screen.findAllByRole('button', {
    name: /^(Choose accounts to post to|Add accounts)$/,
  })
  await user.click(buttons.at(-1)!)
  await user.click(await screen.findByRole('checkbox', { name }))
}

/** The header's button for a new chat; a new chat's title reads the same. */
const newChatButton = (dialog: HTMLElement) =>
  within(dialog)
    .getAllByRole('button', { name: 'New chat' })
    .find((element) => !element.hasAttribute('aria-expanded'))!

/** Opens the chat list that fills the panel, from the chat's title. */
async function openList(user: ReturnType<typeof userEvent.setup>, dialog: HTMLElement) {
  const title = within(dialog)
    .getAllByTitle('Chats')
    .find((element) => element.getAttribute('aria-expanded') === 'false')!
  await user.click(title)
  return within(dialog).findByRole('textbox', { name: 'Search chats…' })
}

describe('Assistant in work mode', () => {
  beforeEach(() => {
    i18n.changeLanguage('en-US')
    window.localStorage.clear()
    // Work mode was the one last used: the chat opens in it.
    window.localStorage.setItem(MODE_KEY, 'work')
  })

  it.each([
    ['AI is switched off', { enabled: false }],
    ['this person cannot create posts', { canGenerate: false }],
  ])('stays hidden when %s', async (_, availability) => {
    mockApi(availability)
    renderButton()
    await waitFor(() => expect(screen.queryByRole('button')).not.toBeInTheDocument())
  })

  it('offers to connect an account when there is none, and leaves to connect it', async () => {
    mockApi({ pages: [] })
    const { user } = renderButton()
    const dialog = await openDialog(user)

    expect(within(dialog).getByText('Connect an account to start')).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: 'Connect TikTok' })).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Connect Facebook' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('says why connected Pages take no post, and tells a member whom to ask', async () => {
    mockApi({
      pages: [],
      canManageChannels: false,
      unpostablePages: [{ id: 'page-c', name: 'Coffee House', platform: 'facebook' }],
    })
    const { user } = renderButton()
    const dialog = await openDialog(user)

    expect(within(dialog).getByText('Cannot post to Coffee House yet')).toBeInTheDocument()
    expect(
      within(dialog).getByText(/Ask a Workspace admin to connect it again/),
    ).toBeInTheDocument()
    expect(within(dialog).queryByRole('button', { name: /Facebook/ })).not.toBeInTheDocument()
  })

  it('starts a new chat, follows the turn and offers the suggestion with its actions', async () => {
    let polls = 0
    mockApi({}, () => {
      polls += 1
      return chat([
        polls < 2 ? turn({ status: 'running', phase: 'writing', suggestion: null }) : turn(),
      ])
    })
    const keys: string[] = []
    let body: unknown
    server.use(
      http.post('*/brands/brand-1/ai/generations', async ({ request }) => {
        keys.push(request.headers.get('Idempotency-Key') ?? '')
        body = await request.json()
        return HttpResponse.json(
          { data: { id: 'gen-1', conversationId: 'conv-1' } },
          { status: 201 },
        )
      }),
    )
    const { user, onUseSuggestion } = renderButton()
    const dialog = await openDialog(user)
    expect(within(dialog).getByText('Get started')).toBeInTheDocument()
    await user.type(
      within(dialog).getByLabelText('What do you want to post about?'),
      ' New cold brew ',
    )
    // With several Pages and none picked, the Page list is already open in the left column.
    await pickPage(user, 'Page A')
    await user.click(within(dialog).getByRole('button', { name: /Create post/ }))

    expect(await within(dialog).findByText('Writing the content')).toBeInTheDocument()
    expect(body).toEqual({
      socialAccountIds: ['page-a'],
      platform: 'facebook',
      brief: { topic: 'New cold brew' },
    })
    expect(keys[0]).toMatch(/^[0-9a-f-]{36}$/)
    // The chat it opened is remembered for next time.
    expect(window.localStorage.getItem(CHAT_KEY)).toBe('conv-1')

    expect(
      await within(dialog).findByText('Cold brew is here', {}, { timeout: 5000 }),
    ).toBeInTheDocument()
    for (const name of ['Publish now', 'Try another idea', 'Edit again'])
      expect(within(dialog).getByRole('button', { name })).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Use' }))
    expect(onUseSuggestion).toHaveBeenCalledWith({
      generationId: 'gen-1',
      platform: 'facebook',
      socialAccountIds: ['page-a'],
      captions: { 'page-a': 'Cold brew is here', 'page-b': 'Cold brew for B' },
      images: [{ id: 'img-1', name: 'ai-1', url: 'https://files.test/ai-1', type: 'image' }],
      format: null,
    })
  }, 10000)

  it('reopens the chat it was on, and a new chat stays new after closing', async () => {
    window.localStorage.setItem(CHAT_KEY, 'conv-1')
    mockApi({}, () => chat([turn()]))
    const { user } = renderButton()
    let dialog = await openDialog(user)
    expect(await within(dialog).findByText('Cold brew is here')).toBeInTheDocument()

    await user.click(newChatButton(dialog))
    expect(within(dialog).getByText('Get started')).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: /close/i }))
    dialog = await openDialog(user)
    expect(within(dialog).getByText('Get started')).toBeInTheDocument()
    expect(window.localStorage.getItem(CHAT_KEY)).toBeNull()

    // The list fills the panel from the chat's title, and says how long chats are kept.
    const search = await openList(user, dialog)
    expect(
      within(dialog).getByText(
        'Chats are kept for 30 days after the last message. Pinned chats are kept until unpinned.',
      ),
    ).toBeInTheDocument()
    expect(search).toHaveFocus()
    await user.type(search, 'nothing like it')
    expect(within(dialog).getByText('No chats match.')).toBeInTheDocument()
    await user.clear(search)
    await user.click(within(dialog).getByRole('button', { name: /^New cold brew/ }))
    expect(await within(dialog).findByText('Cold brew is here')).toBeInTheDocument()
  })

  it('deletes a chat after a confirmation and leaves the open one for a new chat', async () => {
    window.localStorage.setItem(CHAT_KEY, 'conv-1')
    mockApi({}, () => chat([turn()]))
    let deleted: string | null = null
    server.use(
      http.delete('*/brands/brand-1/ai/advisor/conversations/:id', ({ params }) => {
        deleted = String(params.id)
        return new HttpResponse(null, { status: 204 })
      }),
    )
    const { user } = renderButton()
    const dialog = await openDialog(user)
    expect(await within(dialog).findByText('Cold brew is here')).toBeInTheDocument()

    await user.click(within(dialog).getByRole('button', { name: 'Actions for New cold brew' }))
    await user.click(await screen.findByRole('menuitem', { name: /Delete/ }))
    expect(deleted).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Delete chat' }))

    await waitFor(() => expect(deleted).toBe('conv-1'))
    expect(await within(dialog).findByText('Get started')).toBeInTheDocument()
  })

  it('pins a chat above the others, and asks before unpinning one past the retention', async () => {
    mockApi()
    let pinnedAt: string | null = null
    const sent: unknown[] = []
    const summary = () => ({
      id: 'conv-1',
      title: 'New cold brew',
      // Older than the 30 days kept: only its pin keeps it.
      lastActivityAt: new Date(Date.now() - 40 * 24 * 60 * 60 * 1000).toISOString(),
      pending: false,
      pinnedAt,
      modes: ['work'],
    })
    server.use(
      http.get('*/brands/brand-1/ai/advisor/conversations', () =>
        HttpResponse.json({ data: [summary()] }),
      ),
      http.patch('*/brands/brand-1/ai/advisor/conversations/:id', async ({ request }) => {
        const body = (await request.json()) as { pinned: boolean }
        sent.push(body)
        pinnedAt = body.pinned ? '2026-12-01T08:00:00.000Z' : null
        return HttpResponse.json({ data: summary() })
      }),
    )
    const { user } = renderButton()
    const dialog = await openDialog(user)
    await openList(user, dialog)
    const options = () => within(dialog).findByRole('button', { name: 'Actions for New cold brew' })

    await user.click(await options())
    await user.click(await screen.findByRole('menuitem', { name: 'Pin' }))
    await waitFor(() => expect(sent).toEqual([{ pinned: true }]))
    expect(await within(dialog).findByText('Pinned')).toBeInTheDocument()

    await user.click(await options())
    await user.click(await screen.findByRole('menuitem', { name: 'Unpin' }))
    expect(await screen.findByText(/past the 30 days chats are kept/)).toBeInTheDocument()
    expect(sent).toHaveLength(1)
    await user.click(screen.getByRole('button', { name: 'Unpin' }))
    await waitFor(() => expect(sent).toEqual([{ pinned: true }, { pinned: false }]))
  })

  it('renames a chat in place: Enter saves, Escape keeps the old name', async () => {
    mockApi()
    let renamed: unknown
    server.use(
      http.patch('*/brands/brand-1/ai/advisor/conversations/:id', async ({ request }) => {
        renamed = await request.json()
        return HttpResponse.json({
          data: {
            id: 'conv-1',
            title: 'Cold brew launch',
            lastActivityAt: '2026-11-07T08:00:00.000Z',
            pending: false,
            pinnedAt: null,
          },
        })
      }),
    )
    const { user } = renderButton()
    const dialog = await openDialog(user)
    await openList(user, dialog)
    const openMenu = async () => {
      await user.click(
        await within(dialog).findByRole('button', { name: 'Actions for New cold brew' }),
      )
      await user.click(await screen.findByRole('menuitem', { name: 'Rename' }))
      return screen.getByRole('textbox', { name: 'Rename chat' })
    }

    let field = await openMenu()
    await user.clear(field)
    await user.type(field, 'Something else{Escape}')
    expect(renamed).toBeUndefined()
    expect(dialog).toBeInTheDocument()

    field = await openMenu()
    expect(field).toHaveValue('New cold brew')
    await user.clear(field)
    await user.type(field, '  Cold brew   launch {Enter}')
    await waitFor(() => expect(renamed).toEqual({ title: 'Cold brew launch' }))
  })

  it('shows hopping dots instead of the menu while the AI answers a chat', async () => {
    mockApi()
    server.use(
      http.get('*/brands/brand-1/ai/advisor/conversations', () =>
        HttpResponse.json({
          data: [
            {
              id: 'conv-1',
              title: 'New cold brew',
              lastActivityAt: '2026-11-07T08:00:00.000Z',
              pending: true,
              pinnedAt: null,
              modes: ['work'],
            },
          ],
        }),
      ),
    )
    const { user } = renderButton()
    const dialog = await openDialog(user)
    await openList(user, dialog)
    expect(
      await within(dialog).findByRole('status', { name: 'The AI is answering' }),
    ).toBeInTheDocument()
    expect(
      within(dialog).queryByRole('button', { name: 'Actions for New cold brew' }),
    ).not.toBeInTheDocument()
  })

  it('keeps the Pages chosen for the next time, without ones no longer usable', async () => {
    window.localStorage.setItem(
      'socialops.ai-pages.user-1.brand-1',
      JSON.stringify(['page-b', 'page-gone']),
    )
    mockApi()
    const { user } = renderButton()
    let dialog = await openDialog(user)
    // With Pages already chosen, they show as chips over the composer.
    const chips = await within(dialog).findByRole('group', { name: 'Post to' })
    expect(within(chips).getByText('Page B')).toBeInTheDocument()
    expect(within(chips).queryByText('Page A')).not.toBeInTheDocument()
    await user.click(within(chips).getByRole('button', { name: 'Add accounts' }))
    expect(await screen.findByRole('checkbox', { name: 'Page B' })).toBeChecked()
    expect(screen.getByRole('checkbox', { name: 'Page A' })).not.toBeChecked()

    await user.click(screen.getByRole('checkbox', { name: 'Page A' }))
    await user.click(within(dialog).getByRole('button', { name: /close/i }))
    dialog = await openDialog(user)
    const reopened = await within(dialog).findByRole('group', { name: 'Post to' })
    expect(within(reopened).getByText('Page A')).toBeInTheDocument()
    expect(within(reopened).getByText('Page B')).toBeInTheDocument()
    expect(
      JSON.parse(window.localStorage.getItem('socialops.ai-pages.user-1.brand-1') ?? '[]'),
    ).toEqual(['page-b', 'page-a'])
  })

  it('asks once for accounts on two networks, and keeps both when one is ticked', async () => {
    mockApi({
      pages: [
        { id: 'page-a', name: 'Page A', platform: 'facebook' },
        { id: 'tt-1', name: 'TikTok One', platform: 'tiktok' },
      ],
    })
    let body: unknown
    server.use(
      http.post('*/brands/brand-1/ai/generations', async ({ request }) => {
        body = await request.json()
        return HttpResponse.json(
          { data: { id: 'gen-1', conversationId: 'conv-1' } },
          { status: 201 },
        )
      }),
    )
    const { user } = renderButton()
    const dialog = await openDialog(user)
    await user.type(within(dialog).getByLabelText('What do you want to post about?'), 'Khai trương')
    // The only Facebook Page is already chosen; a TikTok account joins it.
    await pickPage(user, 'TikTok One')
    expect(screen.getByRole('checkbox', { name: 'Page A' })).toBeChecked()
    const chips = within(dialog).getByRole('group', { name: 'Post to' })
    expect(within(chips).getByText('Page A')).toBeInTheDocument()
    expect(within(chips).getByText('TikTok One')).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: /Create post/ }))
    // No network is named: the AI makes a post for each.
    await waitFor(() =>
      expect(body).toEqual({
        socialAccountIds: ['page-a', 'tt-1'],
        brief: { topic: 'Khai trương' },
      }),
    )
  })

  it('shows a plan in the table the AI laid out, writes the latest one, and keeps the table', async () => {
    window.localStorage.setItem(CHAT_KEY, 'conv-1')
    const ahead = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString()
    const idea = (id: string, title: string, days: number) => ({
      id,
      title,
      instruction: `Write about ${title}`,
      socialAccountIds: ['page-a'],
      format: 'facebook_feed' as const,
      publishAt: ahead(days),
    })
    const table = '| Day | Hook |\n|---|---|\n| Mon | Gymer breakfast |\n| Tue | Coffee first |'
    const older = turn({
      id: 'gen-0',
      suggestion: null,
      reply: 'An older plan.',
      ideas: [idea('idea-0', 'Old idea', 1)],
    })
    const ideas = [idea('idea-1', 'Gymer breakfast', 1), idea('idea-2', 'Coffee first', 2)]
    let current = turn({ suggestion: null, reply: `Here is a 2-day plan.\n\n${table}`, ideas })
    mockApi({}, () => chat([older, current]))
    let written = ''
    server.use(
      http.post('*/brands/brand-1/ai/generations/:id/write-plan', ({ params }) => {
        written = String(params.id)
        current = turn({
          ...current,
          posts: [
            turn({ id: 'post-1', kind: 'post', format: 'facebook_feed', publishAt: ahead(1) }),
            turn({ id: 'post-2', kind: 'post', format: 'facebook_feed', publishAt: ahead(2) }),
          ],
        })
        return HttpResponse.json(
          { data: { id: 'gen-1', conversationId: 'conv-1' } },
          { status: 201 },
        )
      }),
    )
    const { user } = renderButton()
    const dialog = await openDialog(user)

    // The AI's own columns, as it wrote them.
    expect(await within(dialog).findByRole('columnheader', { name: 'Hook' })).toBeInTheDocument()
    expect(within(dialog).getByRole('cell', { name: 'Coffee first' })).toBeInTheDocument()
    // A plan asked for again replaces the older one, which can no longer be written.
    expect(within(dialog).getByText('A newer plan below replaced this one.')).toBeInTheDocument()
    expect(within(dialog).getAllByRole('button', { name: /^Write/ })).toHaveLength(1)

    await user.click(within(dialog).getByRole('button', { name: 'Write 2 posts' }))
    await waitFor(() => expect(written).toBe('gen-1'))
    // Written, the table stays above a tab per post, ready to schedule together.
    expect(
      await within(dialog).findByRole('button', { name: 'Schedule all 2' }, { timeout: 3000 }),
    ).toBeInTheDocument()
    expect(within(dialog).getByRole('columnheader', { name: 'Hook' })).toBeInTheDocument()
    expect(within(dialog).getByRole('tab', { name: /Gymer breakfast/ })).toBeInTheDocument()
  })

  it('shows a request split into posts as a tab per post, posting all of them in one tap', async () => {
    window.localStorage.setItem(CHAT_KEY, 'conv-1')
    const facebook = turn({ id: 'post-fb', kind: 'post', format: 'facebook_feed' })
    const tiktok = turn({
      id: 'post-tt',
      kind: 'post',
      platform: 'tiktok',
      socialAccountIds: ['tt-1'],
      format: 'tiktok_photo',
      suggestion: { captions: { 'tt-1': 'Khai trương rồi!' }, images: [] },
    })
    mockApi(
      {
        pages: [
          { id: 'page-a', name: 'Page A', platform: 'facebook' },
          { id: 'tt-1', name: 'TikTok One', platform: 'tiktok' },
        ],
        canPublishDirect: false,
      },
      () =>
        chat([
          turn({
            socialAccountIds: ['page-a', 'tt-1'],
            suggestion: null,
            posts: [facebook, tiktok],
          }),
        ]),
    )
    const posted: Array<{ id: string; body: unknown }> = []
    server.use(
      http.get('*/brands/brand-1/tiktok/creator-info', () =>
        HttpResponse.json({
          data: {
            accountId: 'tt-1',
            privacyLevelOptions: ['SELF_ONLY'],
            commentDisabled: false,
            duetDisabled: false,
            stitchDisabled: false,
            maxVideoPostDurationSec: 600,
            canUploadDrafts: true,
          },
        }),
      ),
      http.post('*/brands/brand-1/ai/generations/:id/post', async ({ request, params }) => {
        posted.push({ id: String(params.id), body: await request.json() })
        return HttpResponse.json({ data: { contentId: `content-${params.id}` } }, { status: 201 })
      }),
    )
    const { user } = renderButton()
    const dialog = await openDialog(user)

    expect(await within(dialog).findByRole('tab', { name: /Page A/ })).toBeInTheDocument()
    const tiktokTab = within(dialog).getByRole('tab', { name: /TikTok One/ })
    expect(within(dialog).getByText('Facebook post · 1 image')).toBeInTheDocument()
    const all = within(dialog).getByRole('button', { name: 'Post all 2' })
    // The TikTok post still needs who can see it.
    expect(all).toBeDisabled()
    expect(within(dialog).getByText('Still to choose on: TikTok One.')).toBeInTheDocument()

    await user.click(tiktokTab)
    await user.click(await within(dialog).findByRole('combobox', { name: 'Who can see this post' }))
    await user.click(await screen.findByText('Only me'))
    await waitFor(() => expect(all).toBeEnabled())
    await user.click(all)
    await waitFor(() => expect(posted).toHaveLength(2))
    expect(posted).toEqual([
      { id: 'post-fb', body: { intent: 'approval_publish_now' } },
      {
        id: 'post-tt',
        body: {
          intent: 'approval_publish_now',
          tiktok: expect.objectContaining({ privacyLevel: 'SELF_ONLY' }),
        },
      },
    ])
  })

  it('publishes after a confirmation, then shows the suggestion as used', async () => {
    window.localStorage.setItem(CHAT_KEY, 'conv-1')
    let posted = false
    mockApi({}, () => chat([turn(posted ? { contentId: 'content-1' } : {})]))
    let intent: unknown
    server.use(
      http.post('*/brands/brand-1/ai/generations/gen-1/post', async ({ request }) => {
        intent = ((await request.json()) as { intent: string }).intent
        posted = true
        return HttpResponse.json({ data: { contentId: 'content-1' } }, { status: 201 })
      }),
    )
    const { user, onCreated, onOpenContent } = renderButton()
    const dialog = await openDialog(user)
    await user.click(await within(dialog).findByRole('button', { name: 'Publish now' }))
    const confirm = (await screen.findByText('Publish this post now?')).closest<HTMLElement>(
      '[role="dialog"]',
    )!
    expect(within(confirm).getByText('It will be published to: Page A.')).toBeInTheDocument()
    await user.click(within(confirm).getByRole('button', { name: 'Publish now' }))
    await waitFor(() => expect(intent).toBe('publish_now'))
    expect(onCreated).toHaveBeenCalled()
    expect(await within(dialog).findByText('Used')).toBeInTheDocument()
    expect(within(dialog).queryByRole('button', { name: 'Use' })).not.toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Open post' }))
    expect(onOpenContent).toHaveBeenCalledWith('content-1', 'facebook')
  })

  it('lets someone who needs approval only send the suggestion for approval', async () => {
    window.localStorage.setItem(CHAT_KEY, 'conv-1')
    mockApi({ canPublishDirect: false }, () => chat([turn()]))
    let intent: unknown
    server.use(
      http.post('*/brands/brand-1/ai/generations/gen-1/post', async ({ request }) => {
        intent = ((await request.json()) as { intent: string }).intent
        return HttpResponse.json({ data: { contentId: 'content-1' } }, { status: 201 })
      }),
    )
    const { user } = renderButton()
    const dialog = await openDialog(user)
    await user.click(
      await within(dialog).findByRole('button', { name: 'Send for approval, post now' }),
    )
    await waitFor(() => expect(intent).toBe('approval_publish_now'))
    expect(within(dialog).queryByRole('button', { name: 'Publish now' })).not.toBeInTheDocument()
  })

  it('shows the avatar of each Page the answer is for', async () => {
    window.localStorage.setItem(CHAT_KEY, 'conv-1')
    const url = 'https://files.test/page-b.png'
    mockApi(
      {
        pages: [
          { id: 'page-a', name: 'Page A', platform: 'facebook' },
          { id: 'page-b', name: 'Page B', platform: 'facebook', avatarUrl: url },
        ],
      },
      () => chat([turn({ socialAccountIds: ['page-a', 'page-b'] })]),
    )
    const { user } = renderButton()
    const dialog = await openDialog(user)
    expect(await within(dialog).findByRole('tab', { name: /Page B/ })).toBeInTheDocument()
    const card = dialog.querySelector<HTMLElement>('[data-turn-card]')!
    expect(card.querySelector(`img[src="${url}"]`)).not.toBeNull()
  })

  it('scrolls to the answer being edited and lights up its card', async () => {
    window.localStorage.setItem(CHAT_KEY, 'conv-1')
    mockApi({}, () => chat([turn()]))
    const scrolled: Element[] = []
    const original = Element.prototype.scrollIntoView
    Element.prototype.scrollIntoView = function (this: Element) {
      scrolled.push(this)
    }
    try {
      const { user } = renderButton()
      const dialog = await openDialog(user)
      await user.click(await within(dialog).findByRole('button', { name: 'Edit again' }))
      await user.click(within(dialog).getByRole('button', { name: 'Editing the suggestion' }))
      expect(scrolled).toEqual([dialog.querySelector('[data-turn-answer="gen-1"]')])
      expect(dialog.querySelector('[data-turn-card]')).toHaveClass('ai-turn-flash')
    } finally {
      Element.prototype.scrollIntoView = original
    }
  })

  it('shows how long the AI worked, copies its caption and offers another idea as icons', async () => {
    window.localStorage.setItem(CHAT_KEY, 'conv-1')
    mockApi({}, () => chat([turn()]))
    const { user } = renderButton()
    const dialog = await openDialog(user)
    expect(await within(dialog).findByText('Worked for 2m 22s')).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Copy caption' }))
    expect(await navigator.clipboard.readText()).toBe('Cold brew is here')
    // The icon answers for a moment; no toast.
    const copied = await within(dialog).findByRole('button', { name: 'Copied' })
    expect(screen.queryByText('Copied')).not.toBeInTheDocument()
    await waitFor(() => expect(copied).toHaveAccessibleName('Copy caption'), { timeout: 3000 })
    expect(within(dialog).getByRole('button', { name: 'Try another idea' })).toBeEnabled()
  })

  it('asks for another idea and edits a suggestion, each as a new turn', async () => {
    window.localStorage.setItem(CHAT_KEY, 'conv-1')
    mockApi({}, () => chat([turn()]))
    const calls: Array<{ path: string; body: unknown }> = []
    server.use(
      http.post('*/brands/brand-1/ai/generations/gen-1/:action', async ({ request, params }) => {
        calls.push({ path: String(params.action), body: await request.json() })
        return HttpResponse.json(
          { data: { id: 'gen-2', conversationId: 'conv-1' } },
          { status: 201 },
        )
      }),
    )
    const { user } = renderButton()
    const dialog = await openDialog(user)
    await user.click(await within(dialog).findByRole('button', { name: 'Try another idea' }))
    await waitFor(() => expect(calls).toEqual([{ path: 'retry', body: {} }]))

    await user.click(within(dialog).getByRole('button', { name: 'Edit again' }))
    expect(within(dialog).getByText('Editing the suggestion')).toBeInTheDocument()
    await user.type(within(dialog).getByLabelText('What should change?'), 'Shorter')
    await user.click(within(dialog).getByRole('button', { name: /Create post/ }))
    await waitFor(() =>
      expect(calls[1]).toEqual({ path: 'edit', body: { instruction: 'Shorter' } }),
    )
    expect(within(dialog).queryByText('Editing the suggestion')).not.toBeInTheDocument()
  })

  it('offers only to let the AI remake a post that broke the rules of its kind', async () => {
    window.localStorage.setItem(CHAT_KEY, 'conv-1')
    mockApi({}, () =>
      chat([
        turn({ kind: 'post', format: 'facebook_story', formatErrorCode: 'STORY_MEDIA_REQUIRED' }),
      ]),
    )
    const calls: Array<{ path: string; body: unknown }> = []
    server.use(
      http.post('*/brands/brand-1/ai/generations/gen-1/:action', async ({ request, params }) => {
        calls.push({ path: String(params.action), body: await request.json() })
        return HttpResponse.json(
          { data: { id: 'gen-2', conversationId: 'conv-1' } },
          { status: 201 },
        )
      }),
    )
    const { user } = renderButton()
    const dialog = await openDialog(user)
    const fix = await within(dialog).findByRole('button', { name: 'Let AI fix it' })
    // It cannot be posted as it is.
    expect(within(dialog).queryByRole('button', { name: 'Publish now' })).not.toBeInTheDocument()
    await user.click(fix)
    await waitFor(() => expect(calls).toEqual([{ path: 'remake', body: {} }]))
  })

  it('shows a turn sent for approval with a link to its post', async () => {
    window.localStorage.setItem(CHAT_KEY, 'conv-1')
    mockApi({}, () => chat([turn({ autoSubmit: true, contentId: 'content-1', suggestion: null })]))
    const { user, onOpenContent } = renderButton()
    const dialog = await openDialog(user)
    expect(await within(dialog).findByText('Sent for approval')).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Open post' }))
    expect(onOpenContent).toHaveBeenCalledWith('content-1', 'facebook')
  })

  it('marks the images the customer sent and names the files the AI could not read', async () => {
    window.localStorage.setItem(CHAT_KEY, 'conv-1')
    const photo = {
      id: 'att-1',
      type: 'image' as const,
      name: 'mon-moi.png',
      url: 'https://files.test/mon-moi.png',
      fromCustomer: true,
    }
    mockApi({}, () =>
      chat([
        turn({
          attachments: [photo],
          imageAction: 'use_attachment',
          suggestion: { captions: { 'page-a': 'Cold brew is here' }, images: [photo] },
          unreadableFiles: ['scan.pdf', 'locked.pdf'],
        }),
      ]),
    )
    const { user } = renderButton()
    const dialog = await openDialog(user)
    const images = await within(dialog).findByRole('list', { name: 'Suggestion images' })
    expect(within(images).getByText('Your image')).toBeInTheDocument()
    expect(
      within(dialog).getByText(
        'Could not read scan.pdf, locked.pdf, so the AI did not use what it says.',
      ),
    ).toBeInTheDocument()
  })

  it('shows the image step only once the AI chooses to make one', async () => {
    window.localStorage.setItem(CHAT_KEY, 'conv-1')
    let current = turn({ status: 'running', phase: 'writing', imageAction: null, suggestion: null })
    mockApi({}, () => chat([current]))
    const { user } = renderButton()
    const dialog = await openDialog(user)
    expect(await within(dialog).findByText('Writing the content')).toBeInTheDocument()
    expect(within(dialog).queryByText('Create the image')).not.toBeInTheDocument()
    current = { ...current, phase: 'image', imageAction: 'generate' }
    expect(
      await within(dialog).findByText('Creating the image', {}, { timeout: 5000 }),
    ).toBeInTheDocument()
  })

  it('shows an answer in the chat as words, with no suggestion or actions', async () => {
    window.localStorage.setItem(CHAT_KEY, 'conv-1')
    mockApi({}, () => chat([turn({ suggestion: null, reply: 'Hello there!' })]))
    const { user } = renderButton()
    const dialog = await openDialog(user)
    expect(await within(dialog).findByText('Hello there!')).toBeInTheDocument()
    expect(within(dialog).queryByRole('button', { name: 'Use' })).not.toBeInTheDocument()
    expect(within(dialog).queryByText(/Something went wrong/)).not.toBeInTheDocument()
  })

  it('says only what the AI is doing while it thinks', async () => {
    window.localStorage.setItem(CHAT_KEY, 'conv-1')
    mockApi({}, () => chat([turn({ status: 'running', phase: 'analyzing', suggestion: null })]))
    const { user } = renderButton()
    const dialog = await openDialog(user)
    expect(await within(dialog).findByText('Thinking')).toBeInTheDocument()
    expect(within(dialog).queryByText('Writing the content')).not.toBeInTheDocument()
  })

  it('counts the time up while the AI works', async () => {
    window.localStorage.setItem(CHAT_KEY, 'conv-1')
    const createdAt = new Date(Date.now() - 5_000).toISOString()
    mockApi({}, () =>
      chat([
        turn({
          status: 'running',
          phase: 'analyzing',
          suggestion: null,
          createdAt,
          finishedAt: null,
        }),
      ]),
    )
    const { user } = renderButton()
    const dialog = await openDialog(user)
    const first = await within(dialog).findByText(/^Worked for \d+s$/)
    const seconds = () => Number(/(\d+)s$/.exec(first.textContent ?? '')?.[1])
    const before = seconds()
    await waitFor(() => expect(seconds()).toBeGreaterThan(before), { timeout: 2500 })
  })

  describe('the live text', () => {
    /** Answers the turn's stream with these events, then closes it as the API does. */
    const stream = (events: object[]) =>
      server.use(
        http.get(
          '*/brands/brand-1/ai/generations/gen-1/stream',
          () =>
            new HttpResponse(events.map((event) => `data: ${JSON.stringify(event)}\n\n`).join(''), {
              headers: { 'content-type': 'text/event-stream' },
            }),
        ),
      )

    it('shows only the progress while captions are written, never the text in the making', async () => {
      window.localStorage.setItem(CHAT_KEY, 'conv-1')
      mockApi({}, () => chat([turn({ status: 'running', phase: 'writing', suggestion: null })]))
      const { user } = renderButton()
      const dialog = await openDialog(user)
      expect(await within(dialog).findByText('Writing the content')).toBeInTheDocument()
      expect(within(dialog).queryByRole('button', { name: 'Use' })).not.toBeInTheDocument()
    })

    it('takes an answer back when the AI makes a post instead, and ignores an older message', async () => {
      window.localStorage.setItem(CHAT_KEY, 'conv-1')
      stream([
        { kind: 'reply', text: 'Let me ask', seq: 1 },
        { kind: 'clear', seq: 2 },
        { kind: 'reply', text: 'Late and old', seq: 1 },
      ])
      mockApi({}, () => chat([turn({ status: 'running', phase: 'writing', suggestion: null })]))
      const { user } = renderButton()
      const dialog = await openDialog(user)
      expect(await within(dialog).findByText('Writing the content')).toBeInTheDocument()
      await waitFor(() => expect(within(dialog).queryByText('Let me ask')).not.toBeInTheDocument())
      expect(within(dialog).queryByText('Late and old')).not.toBeInTheDocument()
    })

    it('streams an answer in the chat', async () => {
      window.localStorage.setItem(CHAT_KEY, 'conv-1')
      stream([{ kind: 'reply', text: 'Hello! What should', seq: 1 }])
      mockApi({}, () => chat([turn({ status: 'running', phase: 'analyzing', suggestion: null })]))
      const { user } = renderButton()
      const dialog = await openDialog(user)
      expect(await within(dialog).findByText('Hello! What should')).toBeInTheDocument()
    })

    it('says a turn is waiting in line rather than seeming stuck', async () => {
      window.localStorage.setItem(CHAT_KEY, 'conv-1')
      mockApi({}, () => chat([turn({ status: 'queued', phase: 'queued', suggestion: null })]))
      const { user } = renderButton()
      const dialog = await openDialog(user)
      expect(await within(dialog).findByText('Waiting in line')).toBeInTheDocument()
    })
  })

  it('shows the caption while images are made, with no actions until they are done', async () => {
    window.localStorage.setItem(CHAT_KEY, 'conv-1')
    const current = turn({
      status: 'running',
      phase: 'image',
      suggestion: null,
      partial: {
        captions: { 'page-a': 'Words first' },
        images: [],
        pendingImages: 2,
        pendingVideos: 0,
        videoProgress: null,
      },
    })
    mockApi({}, () => chat([current]))
    const { user } = renderButton()
    const dialog = await openDialog(user)
    expect(await within(dialog).findByText('Words first')).toBeInTheDocument()
    expect(within(dialog).getByText('Creating the image')).toBeInTheDocument()
    expect(within(dialog).queryByRole('button', { name: 'Use' })).not.toBeInTheDocument()
  })

  it('shows images that came first beside the steps still running', async () => {
    window.localStorage.setItem(CHAT_KEY, 'conv-1')
    const current = turn({
      status: 'running',
      phase: 'writing',
      suggestion: null,
      partial: {
        captions: null,
        images: [
          {
            id: 'i',
            type: 'image',
            name: 'early',
            url: 'https://files.test/i',
            fromCustomer: false,
          },
        ],
        pendingImages: 1,
        pendingVideos: 0,
        videoProgress: null,
      },
    })
    mockApi({}, () => chat([current]))
    const { user } = renderButton()
    const dialog = await openDialog(user)
    expect(await within(dialog).findByText('Writing the content')).toBeInTheDocument()
    expect(within(dialog).getByAltText('early')).toBeInTheDocument()
  })

  it('stops a running turn from the send button, and says it stopped without an error', async () => {
    window.localStorage.setItem(CHAT_KEY, 'conv-1')
    let current = turn({ status: 'running', phase: 'writing', suggestion: null })
    let stopped = ''
    mockApi({}, () => chat([current]))
    server.use(
      http.post('*/brands/brand-1/ai/generations/:id/stop', ({ params }) => {
        stopped = String(params.id)
        current = turn({ status: 'failed', errorCode: 'AI_GENERATION_STOPPED', suggestion: null })
        return new HttpResponse(null, { status: 204 })
      }),
    )
    const { user } = renderButton()
    const dialog = await openDialog(user)
    expect(within(dialog).queryByRole('button', { name: 'Create post' })).not.toBeInTheDocument()
    await user.click(await within(dialog).findByRole('button', { name: 'Stop' }))
    await waitFor(() => expect(stopped).toBe('gen-1'))
    expect(await within(dialog).findByText('Stopped. No Credits were used.')).toBeInTheDocument()
    expect(within(dialog).queryByRole('button', { name: 'Stop' })).not.toBeInTheDocument()
  })

  it('says which step of the edit the editor is at', async () => {
    window.localStorage.setItem(CHAT_KEY, 'conv-1')
    mockApi({}, () =>
      chat([
        turn({
          status: 'running',
          phase: 'montage',
          suggestion: null,
          partial: {
            captions: { 'page-a': 'Words first' },
            images: [],
            pendingImages: 0,
            pendingVideos: 0,
            videoProgress: null,
            pendingMontage: true,
            montageProgress: null,
            montageStage: 'checking',
          },
        }),
      ]),
    )
    const { user } = renderButton()
    const dialog = await openDialog(user)
    expect(await within(dialog).findByText('Checking the draft of the video')).toBeInTheDocument()
  })

  it('says it is watching the video while it picks frames', async () => {
    window.localStorage.setItem(CHAT_KEY, 'conv-1')
    mockApi({}, () =>
      chat([turn({ status: 'running', phase: 'frames', suggestion: null, finishedAt: null })]),
    )
    const { user } = renderButton()
    const dialog = await openDialog(user)
    expect(await within(dialog).findByText('Watching the video to pick frames')).toBeInTheDocument()
  })

  it('shows the frames taken from a video beside the answer, once each', async () => {
    window.localStorage.setItem(CHAT_KEY, 'conv-1')
    const frame = (id: string) => ({
      id,
      type: 'image' as const,
      name: `${id}.jpg`,
      url: `https://files.test/${id}.jpg`,
      fromCustomer: true,
    })
    mockApi({}, () =>
      chat([
        turn({
          suggestion: null,
          reply: 'Đây là 2 khung đẹp nhất trong video.',
          frames: [frame('clip-3.2s'), frame('clip-7.8s')],
        }),
        turn({
          id: 'gen-2',
          frames: [frame('img-1')],
        }),
      ]),
    )
    const { user } = renderButton()
    const dialog = await openDialog(user)
    const lists = await within(dialog).findAllByRole('list', {
      name: 'Frames taken from the video',
    })
    // The second turn's frame is already its suggestion image, so it is not shown twice.
    expect(lists).toHaveLength(1)
    expect(within(lists[0]!).getAllByRole('img')).toHaveLength(2)
  })

  it('says the edit waits for a turn while every editing machine is busy', async () => {
    window.localStorage.setItem(CHAT_KEY, 'conv-1')
    mockApi({}, () =>
      chat([
        turn({
          status: 'running',
          phase: 'montage',
          suggestion: null,
          partial: {
            captions: { 'page-a': 'Words first' },
            images: [],
            pendingImages: 0,
            pendingVideos: 0,
            videoProgress: null,
            pendingMontage: true,
            montageProgress: null,
            montageStage: 'queued',
          },
        }),
      ]),
    )
    const { user } = renderButton()
    const dialog = await openDialog(user)
    expect(
      await within(dialog).findByText('Waiting for a turn to edit the video'),
    ).toBeInTheDocument()
  })

  it('shows how far the video is while it is made, then plays it', async () => {
    window.localStorage.setItem(CHAT_KEY, 'conv-1')
    let current = turn({
      status: 'running',
      phase: 'video',
      imageAction: 'none',
      suggestion: null,
      partial: {
        captions: { 'page-a': 'Words first' },
        images: [],
        pendingImages: 0,
        pendingVideos: 1,
        videoProgress: 40,
      },
    })
    mockApi({}, () => chat([current]))
    const { user } = renderButton()
    const dialog = await openDialog(user)
    expect(await within(dialog).findByText('Creating the video (40%)')).toBeInTheDocument()
    expect(within(dialog).queryByRole('button', { name: 'Use' })).not.toBeInTheDocument()

    current = turn({
      imageAction: 'none',
      suggestion: {
        captions: { 'page-a': 'Words first' },
        images: [
          {
            id: 'vid-1',
            type: 'video',
            name: 'ai-video',
            url: 'https://files.test/ai-video',
            fromCustomer: false,
          },
        ],
      },
    })
    await waitFor(() => expect(dialog.querySelector('video')).toBeInTheDocument(), {
      timeout: 5000,
    })
    // The tile shows its first frame; clicking it opens the full player. The image group around
    // it loads lazily and mounts its tiles again once loaded, so the click is repeated until then.
    const open = i18n.t('common:videoPreview.open', { name: 'ai-video' })
    const player = await waitFor(() => {
      const found = document.querySelector('video[controls]')
      if (!found) fireEvent.click(within(dialog).getByRole('button', { name: open }))
      expect(found).toBeInTheDocument()
      return found
    })
    expect(player).toHaveAttribute('src', 'https://files.test/ai-video')
  })

  it('says when the video provider refused the video', async () => {
    window.localStorage.setItem(CHAT_KEY, 'conv-1')
    mockApi({}, () =>
      chat([
        turn({
          imageAction: 'none',
          suggestion: { captions: { 'page-a': 'Words' }, images: [] },
          videoErrorCode: 'AI_VIDEO_REJECTED',
        }),
      ]),
    )
    const { user } = renderButton()
    const dialog = await openDialog(user)
    expect(
      await within(dialog).findByText(
        'The video service refused this video because of its content. Change the description and try again.',
      ),
    ).toBeInTheDocument()
  })

  it('asks for captions in a new turn when they could not be written, keeping the media', async () => {
    window.localStorage.setItem(CHAT_KEY, 'conv-1')
    mockApi({}, () =>
      chat([
        turn({
          imageAction: 'none',
          suggestion: { captions: { 'page-a': '' }, images: [] },
          captionErrorCode: 'AI_INVALID_OUTPUT',
        }),
      ]),
    )
    const bodies: unknown[] = []
    server.use(
      http.post('*/brands/brand-1/ai/generations', async ({ request }) => {
        bodies.push(await request.json())
        return HttpResponse.json(
          { data: { id: 'gen-2', conversationId: 'conv-1' } },
          { status: 201 },
        )
      }),
    )
    const { user } = renderButton()
    const dialog = await openDialog(user)
    expect(
      await within(dialog).findByText(
        'The captions could not be written. The media is kept, and you can ask the AI again.',
      ),
    ).toBeInTheDocument()
    // Neither editing words that are not there nor another idea, which would drop the media.
    expect(within(dialog).queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument()
    expect(
      within(dialog).queryByRole('button', { name: 'Try another idea' }),
    ).not.toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Write captions' }))
    await waitFor(() =>
      expect(bodies).toEqual([
        expect.objectContaining({
          socialAccountIds: ['page-a'],
          brief: { topic: 'Write captions for the media above' },
          conversationId: 'conv-1',
        }),
      ]),
    )
  })

  it('turns away old Word and Excel files with how to fix them', async () => {
    mockApi()
    const { user } = renderButton()
    const dialog = await openDialog(user)
    const picker = dialog.querySelector<HTMLInputElement>('input[type="file"]')!
    await user.upload(picker, [new File(['x'], 'menu.doc', { type: 'application/msword' })])
    expect(
      await screen.findByText(
        'Old .doc and .xls files cannot be read. Save them as .docx or .xlsx, then attach them again.',
      ),
    ).toBeInTheDocument()
  })

  it('opens a remembered chat that has expired as a new one', async () => {
    window.localStorage.setItem(CHAT_KEY, 'conv-1')
    mockApi()
    server.use(
      http.get('*/brands/brand-1/ai/conversations/conv-1', () =>
        HttpResponse.json(
          { success: false, error: { code: 'RESOURCE_NOT_FOUND', message: 'gone' } },
          { status: 404 },
        ),
      ),
    )
    const { user } = renderButton()
    const dialog = await openDialog(user)
    expect(await within(dialog).findByText('Get started')).toBeInTheDocument()
    await waitFor(() => expect(window.localStorage.getItem(CHAT_KEY)).toBeNull())
  })

  it('sends on Enter, but not on Shift+Enter or while an input method is composing', async () => {
    mockApi()
    const bodies: unknown[] = []
    server.use(
      http.post('*/brands/brand-1/ai/generations', async ({ request }) => {
        bodies.push(await request.json())
        return HttpResponse.json(
          { data: { id: 'gen-1', conversationId: 'conv-1' } },
          { status: 201 },
        )
      }),
    )
    const { user } = renderButton()
    const dialog = await openDialog(user)
    const area = within(dialog).getByLabelText<HTMLTextAreaElement>(
      'What do you want to post about?',
    )
    await user.type(area, 'Cold{Shift>}{Enter}{/Shift}brew')
    expect(area.value).toBe('Cold\nbrew')
    fireEvent.keyDown(area, { key: 'Enter', isComposing: true })
    fireEvent.keyDown(area, { key: 'Enter', keyCode: 229 })
    expect(bodies).toEqual([])
    await waitFor(() =>
      expect(within(dialog).getByRole('button', { name: /Create post/ })).toBeEnabled(),
    )
    await user.type(area, '{Enter}')
    await waitFor(() =>
      expect(bodies).toEqual([
        {
          socialAccountIds: [],
          platform: 'facebook',
          brief: { topic: 'Cold\nbrew' },
        },
      ]),
    )
  })

  it('keeps the send button off until there is a brief, and needs no Page', async () => {
    mockApi()
    let body: unknown
    server.use(
      http.post('*/brands/brand-1/ai/generations', async ({ request }) => {
        body = await request.json()
        return HttpResponse.json(
          { data: { id: 'gen-1', conversationId: 'conv-1' } },
          { status: 201 },
        )
      }),
    )
    const { user } = renderButton()
    const dialog = await openDialog(user)
    const send = within(dialog).getByRole('button', { name: /Create post/ })
    // No brief yet: the button stays off and no message is shown.
    expect(send).toBeDisabled()
    await user.type(within(dialog).getByLabelText('What do you want to post about?'), 'Cold brew')
    await waitFor(() => expect(send).toBeEnabled())
    await user.click(send)
    await waitFor(() =>
      expect(body).toEqual({
        socialAccountIds: [],
        platform: 'facebook',
        brief: { topic: 'Cold brew' },
      }),
    )
  })

  describe('a suggestion made without Pages', () => {
    const general = (): AiGeneration =>
      turn({
        socialAccountIds: [],
        suggestion: { captions: { general: 'Cold brew for all' }, images: [] },
      })

    it('asks which Pages before publishing, and sends those', async () => {
      window.localStorage.setItem(CHAT_KEY, 'conv-1')
      mockApi({}, () => chat([general()]))
      let body: unknown
      server.use(
        http.post('*/brands/brand-1/ai/generations/gen-1/post', async ({ request }) => {
          body = await request.json()
          return HttpResponse.json({ data: { contentId: 'content-1' } }, { status: 201 })
        }),
      )
      const { user } = renderButton()
      const dialog = await openDialog(user)
      expect(await within(dialog).findByText('Cold brew for all')).toBeInTheDocument()
      // No Page yet, so the card names none.
      const card = dialog.querySelector<HTMLElement>('[data-turn-card]')!
      expect(card.querySelector('.text-label-sm')).toBeNull()
      await user.click(within(dialog).getByRole('button', { name: 'Publish now' }))
      const title = await screen.findByText('Pick accounts to post to')
      const popup = title.parentElement!
      const confirmPick = within(popup).getByRole('button', { name: 'Publish now' })
      expect(confirmPick).toBeDisabled()
      await user.click(within(popup).getByRole('checkbox', { name: 'Page B' }))
      await user.click(confirmPick)
      const confirm = (await screen.findByText('Publish this post now?')).closest<HTMLElement>(
        '[role="dialog"]',
      )!
      expect(within(confirm).getByText('It will be published to: Page B.')).toBeInTheDocument()
      await user.click(within(confirm).getByRole('button', { name: 'Publish now' }))
      await waitFor(() =>
        expect(body).toEqual({ intent: 'publish_now', socialAccountIds: ['page-b'] }),
      )
    })

    it('goes to the only Page without asking', async () => {
      window.localStorage.setItem(CHAT_KEY, 'conv-1')
      mockApi(
        {
          pages: [{ id: 'page-a', name: 'Page A', platform: 'facebook' }],
          canPublishDirect: false,
        },
        () => chat([general()]),
      )
      let body: unknown
      server.use(
        http.post('*/brands/brand-1/ai/generations/gen-1/post', async ({ request }) => {
          body = await request.json()
          return HttpResponse.json({ data: { contentId: 'content-1' } }, { status: 201 })
        }),
      )
      const { user } = renderButton()
      const dialog = await openDialog(user)
      await user.click(
        await within(dialog).findByRole('button', { name: 'Send for approval, post now' }),
      )
      await waitFor(() =>
        expect(body).toEqual({ intent: 'approval_publish_now', socialAccountIds: ['page-a'] }),
      )
      expect(screen.queryByText('Pick accounts to post to')).not.toBeInTheDocument()
    })

    it('hands the post screen one caption and lets it ask for the Pages', async () => {
      window.localStorage.setItem(CHAT_KEY, 'conv-1')
      mockApi({}, () => chat([general()]))
      const { user, onUseSuggestion } = renderButton()
      const dialog = await openDialog(user)
      await user.click(await within(dialog).findByRole('button', { name: 'Use' }))
      expect(onUseSuggestion).toHaveBeenCalledWith({
        generationId: 'gen-1',
        platform: 'facebook',
        socialAccountIds: [],
        captions: {},
        generalCaption: 'Cold brew for all',
        images: [],
        format: null,
      })
    })
  })

  it('explains a failed turn in the customer’s words, with no code and no button to send it again', async () => {
    mockApi({}, () =>
      chat([turn({ status: 'failed', errorCode: 'AI_DISABLED', suggestion: null })]),
    )
    server.use(
      http.post('*/brands/brand-1/ai/generations', () =>
        HttpResponse.json({ data: { id: 'gen-1', conversationId: 'conv-1' } }),
      ),
    )
    const { user } = renderButton()
    const dialog = await openDialog(user)
    await user.type(within(dialog).getByLabelText('What do you want to post about?'), 'Sale')
    await pickPage(user, 'Page A')
    await user.click(within(dialog).getByRole('button', { name: /Create post/ }))
    expect(
      await within(dialog).findByText('AI generation is turned off right now.'),
    ).toBeInTheDocument()
    expect(within(dialog).queryByText(/AI_DISABLED/)).not.toBeInTheDocument()
    expect(within(dialog).queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument()
  })

  it('explains when the API turns a request away, as with no AI agent set up', async () => {
    mockApi()
    server.use(
      http.post('*/brands/brand-1/ai/generations', () =>
        HttpResponse.json(
          { error: { code: 'AI_AGENT_NOT_CONFIGURED', message: 'not set up', fields: [] } },
          { status: 409 },
        ),
      ),
    )
    const { user } = renderButton()
    const dialog = await openDialog(user)
    await user.type(within(dialog).getByLabelText('What do you want to post about?'), 'Sale')
    await pickPage(user, 'Page A')
    await user.click(within(dialog).getByRole('button', { name: /Create post/ }))
    expect(await within(dialog).findByText('AI is not set up yet.')).toBeInTheDocument()
    expect(within(dialog).queryByText(/AI_AGENT_NOT_CONFIGURED/)).not.toBeInTheDocument()
  })

  it.each([
    ['AI_QUOTA_EXCEEDED', 'Your AI assistant is out of energy'],
    ['AI_MEMBER_QUOTA_EXCEEDED', 'You have used your Credits'],
  ])('shows the out-of-Credits card for %s, with when they renew', async (code, title) => {
    mockApi()
    server.use(
      http.post('*/brands/brand-1/ai/generations', () =>
        HttpResponse.json({ error: { code, message: 'none left', fields: [] } }, { status: 429 }),
      ),
    )
    const { user } = renderButton()
    const dialog = await openDialog(user)
    await user.type(within(dialog).getByLabelText('What do you want to post about?'), 'Sale')
    await pickPage(user, 'Page A')
    await user.click(within(dialog).getByRole('button', { name: /Create post/ }))
    expect(await within(dialog).findByText(title)).toBeInTheDocument()
    expect(within(dialog).getByText(/Renews/)).toBeInTheDocument()
  })

  it('shows the Credits left of the month, and warns when few remain', async () => {
    mockApi({ creditsRemaining: 5, creditsTotal: 100 })
    const { user } = renderButton()
    const dialog = await openDialog(user)
    // Under the composer, warning once a tenth or less is left.
    expect(await within(dialog).findByText('5/100 Credits')).toHaveClass('text-warning-700')
  })

  it('says there is no limit on a plan without one', async () => {
    mockApi()
    const { user } = renderButton()
    const dialog = await openDialog(user)
    expect(await within(dialog).findByText('Unlimited Credits')).toBeInTheDocument()
  })

  describe('first-run screen', () => {
    const onboardingApi = (state: string, suggestion: unknown = null) =>
      http.get('*/brands/brand-1/ai/onboarding', () =>
        HttpResponse.json({ data: { state, suggestion } }),
      )
    const SUGGESTION = {
      industry: 'Coffee',
      products: null,
      targetAudience: null,
      tonePreset: 'friendly',
      toneNotes: null,
      preferredWords: ['bold'],
    }

    it('proposes a profile, then saves it and opens an empty chat', async () => {
      let confirmed: Record<string, unknown> = {}
      let reads = 0
      mockApi({ needsOnboarding: true })
      server.use(
        onboardingApi('ready'),
        http.post('*/brands/brand-1/ai/onboarding/suggest', () => {
          reads += 1
          return HttpResponse.json({ data: SUGGESTION })
        }),
        http.post('*/brands/brand-1/ai/onboarding/confirm', async ({ request }) => {
          confirmed = (await request.json()) as typeof confirmed
          return new HttpResponse(null, { status: 204 })
        }),
      )
      const { user } = renderButton()
      const dialog = await openDialog(user)
      expect(await within(dialog).findByText('Let AI get to know your Brand')).toBeInTheDocument()
      // Reading the posts is paid and sends them to the AI, so it waits for the press.
      expect(reads).toBe(0)
      await user.click(within(dialog).getByRole('button', { name: 'Read my posts' }))
      expect(await within(dialog).findByDisplayValue('Coffee')).toBeInTheDocument()
      await user.click(within(dialog).getByRole('button', { name: 'Confirm profile' }))
      // Nothing is written for the customer: they start the chat themselves.
      expect(
        await within(dialog).findByLabelText('What do you want to post about?'),
      ).toBeInTheDocument()
      expect(confirmed).toMatchObject({ industry: 'Coffee' })
      expect(confirmed).not.toHaveProperty('topics')
    })

    it('skips to the chat and tells the API, so it does not come back', async () => {
      let skipped = false
      mockApi({ needsOnboarding: true })
      server.use(
        onboardingApi('ready'),
        http.post('*/brands/brand-1/ai/onboarding/skip', () => {
          skipped = true
          return new HttpResponse(null, { status: 204 })
        }),
      )
      const { user } = renderButton()
      const dialog = await openDialog(user)
      await user.click(await within(dialog).findByRole('button', { name: 'Skip' }))
      expect(
        await within(dialog).findByLabelText('What do you want to post about?'),
      ).toBeInTheDocument()
      expect(skipped).toBe(true)
    })

    it('waits while the Page syncs, with a way to fill the profile in now', async () => {
      mockApi({ needsOnboarding: true })
      server.use(onboardingApi('syncing'))
      const { user } = renderButton()
      const dialog = await openDialog(user)
      expect(await within(dialog).findByText("Getting your Page's older posts")).toBeInTheDocument()
      await user.click(within(dialog).getByRole('button', { name: 'Fill in the profile myself' }))
      expect(await within(dialog).findByText('Tell AI about your Brand')).toBeInTheDocument()
    })

    it('asks for the profile on a Page with too few posts', async () => {
      let confirmed = false
      mockApi({ needsOnboarding: true })
      server.use(
        onboardingApi('few_posts'),
        http.post('*/brands/brand-1/ai/onboarding/confirm', () => {
          confirmed = true
          return new HttpResponse(null, { status: 204 })
        }),
      )
      const { user } = renderButton()
      const dialog = await openDialog(user)
      expect(await within(dialog).findByText('Tell AI about your Brand')).toBeInTheDocument()
      await user.click(within(dialog).getByRole('button', { name: 'Confirm profile' }))
      await waitFor(() => expect(confirmed).toBe(true))
    })
  })

  it('uses the only Page without asking', async () => {
    mockApi({ pages: [{ id: 'page-a', name: 'Page A', platform: 'facebook' }] })
    let body: { socialAccountIds?: string[] } = {}
    server.use(
      http.post('*/brands/brand-1/ai/generations', async ({ request }) => {
        body = (await request.json()) as typeof body
        return HttpResponse.json({ data: { id: 'gen-1', conversationId: 'conv-1' } })
      }),
    )
    const { user } = renderButton()
    const dialog = await openDialog(user)
    expect(screen.queryByRole('checkbox', { name: 'Page A' })).not.toBeInTheDocument()
    await user.type(within(dialog).getByLabelText('What do you want to post about?'), 'Sale')
    await user.click(within(dialog).getByRole('button', { name: /Create post/ }))
    await waitFor(() => expect(body.socialAccountIds).toEqual(['page-a']))
  })

  it('guides a first-time user through three steps in place of the empty history', async () => {
    mockApi({ hasProfile: false })
    server.use(
      http.get('*/brands/brand-1/ai/advisor/conversations', () => HttpResponse.json({ data: [] })),
    )
    const { user } = renderButton()
    const dialog = await openDialog(user)
    const steps = await within(dialog).findByRole('region', { name: 'Get started' })
    expect(within(steps).queryByText('(done)')).not.toBeInTheDocument()

    // The second step opens the Pages row, and picking a Page ticks it.
    await user.click(within(steps).getByRole('button', { name: /Choose accounts to post to/ }))
    await user.click(await screen.findByRole('checkbox', { name: 'Page A' }))
    expect(
      within(steps).getByRole('button', { name: /Choose accounts to post to.*done/ }),
    ).toBeInTheDocument()

    await user.click(within(steps).getByRole('button', { name: /Send your first request/ }))
    expect(within(dialog).getByLabelText('What do you want to post about?')).toHaveFocus()
  })

  it('invites setting up the Brand profile when there is none', async () => {
    mockApi({ hasProfile: false })
    const { user } = renderButton()
    const dialog = await openDialog(user)
    expect(
      within(dialog).getByRole('button', { name: 'AI settings: no Brand profile yet' }),
    ).toBeInTheDocument()
  })

  it('uploads picked files at once, shows progress, and lets the API delete a removed one', async () => {
    mockApi()
    const created: Array<{ name: string; mimeType: string }> = []
    const released: string[] = []
    let finishPdf: () => void = () => {}
    const pdfStored = new Promise<void>((resolve) => {
      finishPdf = resolve
    })
    server.use(
      http.post('*/brands/brand-1/ai/attachments', async ({ request }) => {
        const body = (await request.json()) as { name: string; mimeType: string }
        created.push(body)
        return HttpResponse.json(
          { data: { id: `att-${body.name}`, uploadUrl: `https://upload.test/${body.name}` } },
          { status: 201 },
        )
      }),
      http.put('https://upload.test/:name', async ({ params }) => {
        // The PDF stays in flight until the test lets it finish.
        if (params.name === 'brief.pdf') await pdfStored
        return new HttpResponse(null, { status: 200 })
      }),
      http.post('*/brands/brand-1/ai/attachments/:id/finalize', ({ params }) => {
        const name = String(params.id).replace('att-', '')
        return HttpResponse.json({
          data: {
            id: params.id,
            type: name.endsWith('.png') ? 'image' : 'document',
            name,
            url: `https://files.test/${name}`,
          },
        })
      }),
      http.delete('*/brands/brand-1/ai/attachments/:id', ({ params }) => {
        released.push(String(params.id))
        return new HttpResponse(null, { status: 204 })
      }),
      http.post('*/brands/brand-1/ai/generations', async ({ request }) => {
        sent.push(await request.json())
        return HttpResponse.json(
          { data: { id: 'gen-1', conversationId: 'conv-1' } },
          { status: 201 },
        )
      }),
    )
    const sent: unknown[] = []
    const revokeUrl = vi.fn()
    // jsdom has no object URLs; give them for this test only.
    Object.assign(URL, { createObjectURL: () => 'blob:preview', revokeObjectURL: revokeUrl })
    const { user } = renderButton()
    const dialog = await openDialog(user)
    await user.type(within(dialog).getByLabelText('What do you want to post about?'), 'Cold brew')
    await pickPage(user, 'Page A')
    const picker = dialog.querySelector<HTMLInputElement>('input[type="file"]')!
    await user.upload(picker, [
      new File(['x'], 'banner.png', { type: 'image/png' }),
      // Browsers often give Office and PDF files no type; the extension decides.
      new File(['x'], 'brief.pdf', { type: '' }),
    ])

    expect(created).toEqual([
      { name: 'banner.png', mimeType: 'image/png', sizeBytes: 1 },
      { name: 'brief.pdf', mimeType: 'application/pdf', sizeBytes: 1 },
    ])
    // Wait for the lazily loaded preview, which replaces the list once it arrives.
    expect(await within(dialog).findByRole('img', { name: 'banner.png' })).toBeInTheDocument()
    expect(within(dialog).getByRole('status', { name: 'Uploading brief.pdf' })).toBeInTheDocument()
    const list = within(dialog).getByRole('list', { name: 'Attached files' })
    await user.click(within(list).getByRole('button', { name: 'Remove banner.png' }))
    await waitFor(() => expect(released).toEqual(['att-banner.png']))
    expect(revokeUrl).toHaveBeenCalledWith('blob:preview')
    expect(within(list).getAllByRole('listitem')).toHaveLength(1)

    // Sending while a file is still uploading shows the message in the chat at once and empties
    // the composer; it goes to the AI once the file is up, with it.
    await user.click(within(dialog).getByRole('button', { name: /Create post/ }))
    expect(sent).toEqual([])
    const chatList = within(dialog).getByRole('list', { name: 'Conversation' })
    expect(within(chatList).getByText('Cold brew')).toBeInTheDocument()
    expect(within(chatList).getByText(/^Uploading/)).toBeInTheDocument()
    expect(
      within(chatList).getByRole('status', { name: 'Uploading brief.pdf' }),
    ).toBeInTheDocument()
    await waitFor(() =>
      expect(within(dialog).getByLabelText('What do you want to post about?')).toHaveValue(''),
    )
    // The files went with the message: the only list of them left is the one in the chat.
    expect(within(dialog).getAllByRole('list', { name: 'Attached files' })).toEqual([
      within(chatList).getByRole('list', { name: 'Attached files' }),
    ])
    finishPdf()
    await waitFor(() => expect(sent).toHaveLength(1))
    expect(sent[0]).toMatchObject({ attachmentIds: ['att-brief.pdf'] })
    Reflect.deleteProperty(URL, 'createObjectURL')
    Reflect.deleteProperty(URL, 'revokeObjectURL')
  })

  it('attaches a pasted screenshot, named from its type, and leaves pasted text alone', async () => {
    mockApi()
    const created: Array<{ name: string; mimeType: string }> = []
    server.use(
      http.post('*/brands/brand-1/ai/attachments', async ({ request }) => {
        created.push((await request.json()) as { name: string; mimeType: string })
        return HttpResponse.json(
          { data: { id: 'att-1', uploadUrl: 'https://upload.test/shot' } },
          { status: 201 },
        )
      }),
      http.put('https://upload.test/:name', () => new HttpResponse(null, { status: 200 })),
      http.post('*/brands/brand-1/ai/attachments/:id/finalize', () =>
        HttpResponse.json({
          data: { id: 'att-1', type: 'image', name: 'shot.png', url: 'https://files.test/shot' },
        }),
      ),
    )
    Object.assign(URL, { createObjectURL: () => 'blob:preview', revokeObjectURL: vi.fn() })
    const { user } = renderButton()
    const dialog = await openDialog(user)
    const area = within(dialog).getByLabelText('What do you want to post about?')

    const textOnly = fireEvent.paste(area, { clipboardData: { files: [], items: [] } })
    expect(textOnly).toBe(true)

    const shot = new File(['x'], 'image', { type: 'image/png' })
    const handled = fireEvent.paste(area, {
      clipboardData: { files: [shot], items: [{ kind: 'file', getAsFile: () => shot }] },
    })
    expect(handled).toBe(false)
    await waitFor(() => expect(created).toHaveLength(1))
    expect(created[0]).toMatchObject({ mimeType: 'image/png' })
    expect(created[0]!.name).toMatch(/^pasted-\d{14}\.png$/)
    expect(
      within(within(dialog).getByRole('list', { name: 'Attached files' })).getAllByRole('listitem'),
    ).toHaveLength(1)
    Reflect.deleteProperty(URL, 'createObjectURL')
    Reflect.deleteProperty(URL, 'revokeObjectURL')
  })

  it('turns long pasted text into a card the customer can edit, and keeps short text in the box', async () => {
    mockApi()
    const created: Array<{ name: string; mimeType: string; sizeBytes: number }> = []
    const released: string[] = []
    const bodies: string[] = []
    server.use(
      http.post('*/brands/brand-1/ai/attachments', async ({ request }) => {
        created.push(
          (await request.json()) as { name: string; mimeType: string; sizeBytes: number },
        )
        const id = `att-${created.length}`
        return HttpResponse.json(
          { data: { id, uploadUrl: `https://upload.test/${id}` } },
          { status: 201 },
        )
      }),
      http.put('https://upload.test/:id', async ({ request }) => {
        bodies.push(await request.text())
        return new HttpResponse(null, { status: 200 })
      }),
      http.post('*/brands/brand-1/ai/attachments/:id/finalize', ({ params }) =>
        HttpResponse.json({
          data: {
            id: String(params.id),
            type: 'document',
            name: 'pasted.txt',
            url: 'https://files.test/pasted',
          },
        }),
      ),
      http.delete('*/brands/brand-1/ai/attachments/:id', ({ params }) => {
        released.push(String(params.id))
        return new HttpResponse(null, { status: 204 })
      }),
    )
    Object.assign(URL, { createObjectURL: () => 'blob:preview', revokeObjectURL: vi.fn() })
    const { user } = renderButton()
    const dialog = await openDialog(user)
    const area = within(dialog).getByLabelText('What do you want to post about?')
    const clipboard = (text: string) => ({
      clipboardData: { files: [], items: [], getData: () => text },
    })

    // Short text goes in the box as usual.
    expect(fireEvent.paste(area, clipboard('Cold brew'))).toBe(true)
    expect(created).toHaveLength(0)

    const long = `Menu mùa hè\n${'Cà phê muối, trà đào cam sả. '.repeat(50)}`
    expect(fireEvent.paste(area, clipboard(long))).toBe(false)
    await waitFor(() => expect(created).toHaveLength(1))
    expect(created[0]).toMatchObject({ mimeType: 'text/plain' })
    expect(created[0]!.name).toMatch(/^pasted-\d{14}\.txt$/)
    await waitFor(() => expect(bodies).toEqual([long]))
    const list = within(dialog).getByRole('list', { name: 'Attached files' })
    expect(within(list).getByText('Pasted')).toBeInTheDocument()
    expect(within(list).getByText(/^Menu mùa hè/)).toBeInTheDocument()

    await user.click(within(list).getByRole('button', { name: 'Edit pasted text' }))
    const editor = await screen.findByRole('dialog', { name: 'Pasted text' })
    const field = within(editor).getByRole('textbox', { name: 'Pasted text' })
    await user.clear(field)
    await user.type(field, 'Menu mới')
    await user.click(within(editor).getByRole('button', { name: 'Save' }))
    // The changed text is a new file; the old one is let go.
    await waitFor(() => expect(created).toHaveLength(2))
    await waitFor(() => expect(released).toEqual(['att-1']))
    await waitFor(() => expect(bodies.at(-1)).toBe('Menu mới'))
    expect(within(list).getByText('Menu mới')).toBeInTheDocument()
    Reflect.deleteProperty(URL, 'createObjectURL')
    Reflect.deleteProperty(URL, 'revokeObjectURL')
  })

  it('attaches files dropped on the composer, showing where to drop them on the way', async () => {
    mockApi()
    const created: Array<{ name: string; mimeType: string }> = []
    server.use(
      http.post('*/brands/brand-1/ai/attachments', async ({ request }) => {
        created.push((await request.json()) as { name: string; mimeType: string })
        return HttpResponse.json(
          { data: { id: `att-${created.length}`, uploadUrl: 'https://upload.test/file' } },
          { status: 201 },
        )
      }),
      http.put('https://upload.test/:name', () => new HttpResponse(null, { status: 200 })),
      http.post('*/brands/brand-1/ai/attachments/:id/finalize', ({ params }) =>
        HttpResponse.json({
          data: { id: params.id, type: 'image', name: 'a.png', url: 'https://files.test/a' },
        }),
      ),
    )
    Object.assign(URL, { createObjectURL: () => 'blob:preview', revokeObjectURL: vi.fn() })
    const { user } = renderButton()
    const dialog = await openDialog(user)
    const area = within(dialog).getByLabelText('What do you want to post about?')
    const files = [
      new File(['x'], 'photo.png', { type: 'image/png' }),
      new File(['y'], 'brief.pdf', { type: 'application/pdf' }),
    ]
    const dataTransfer = { types: ['Files'], files, items: [], dropEffect: 'none' }

    fireEvent.dragEnter(area, { dataTransfer })
    expect(within(dialog).getByText('Drop images, videos or files here')).toBeInTheDocument()
    fireEvent.drop(area, { dataTransfer })
    expect(within(dialog).queryByText('Drop images, videos or files here')).not.toBeInTheDocument()

    await waitFor(() => expect(created).toHaveLength(2))
    expect(created.map((file) => file.name)).toEqual(['photo.png', 'brief.pdf'])
    Reflect.deleteProperty(URL, 'createObjectURL')
    Reflect.deleteProperty(URL, 'revokeObjectURL')
  })

  it("on TikTok posts only once who can see it is chosen, with TikTok's choices", async () => {
    window.localStorage.setItem(CHAT_KEY, 'conv-1')
    mockApi(
      {
        pages: [
          { id: 'page-a', name: 'Page A', platform: 'facebook' },
          { id: 'tt-1', name: 'TikTok One', platform: 'tiktok' },
        ],
      },
      () =>
        chat([turn({ socialAccountIds: ['tt-1'], platform: 'tiktok', format: 'tiktok_photo' })]),
    )
    let body: unknown
    server.use(
      http.get('*/brands/brand-1/tiktok/creator-info', () =>
        HttpResponse.json({
          data: {
            accountId: 'tt-1',
            privacyLevelOptions: ['FOLLOWER_OF_CREATOR', 'SELF_ONLY'],
            commentDisabled: false,
            duetDisabled: false,
            stitchDisabled: false,
            maxVideoPostDurationSec: 600,
            canUploadDrafts: true,
          },
        }),
      ),
      http.post('*/brands/brand-1/ai/generations/gen-1/post', async ({ request }) => {
        body = await request.json()
        return HttpResponse.json({ data: { contentId: 'content-1' } }, { status: 201 })
      }),
    )
    const { user, onUseSuggestion } = renderButton('tiktok')
    const dialog = await openDialog(user)

    const publish = await within(dialog).findByRole('button', { name: 'Publish now' })
    // TikTok forbids choosing for the person: nothing is picked, so nothing can go yet.
    expect(publish).toBeDisabled()
    expect(
      within(dialog).getByText('Choose who can see the TikTok post to post it.'),
    ).toBeInTheDocument()
    expect(within(dialog).getByText('TikTok photo post · 1 image')).toBeInTheDocument()
    await user.click(await within(dialog).findByRole('combobox', { name: 'Who can see this post' }))
    await user.click(await screen.findByText('Followers'))
    await user.click(within(dialog).getByRole('checkbox', { name: 'Comment' }))
    await waitFor(() => expect(publish).toBeEnabled())
    await user.click(publish)
    // "Publish now" is asked once more, in a dialog of its own.
    await waitFor(() =>
      expect(screen.getAllByRole('button', { name: 'Publish now' })).toHaveLength(2),
    )
    await user.click(screen.getAllByRole('button', { name: 'Publish now' }).at(-1)!)
    await waitFor(() =>
      expect(body).toEqual({
        intent: 'publish_now',
        tiktok: {
          privacyLevel: 'FOLLOWER_OF_CREATOR',
          allowComment: true,
          allowDuet: false,
          allowStitch: false,
          commercialContent: false,
          brandOrganic: false,
          brandContent: false,
        },
      }),
    )

    await user.click(within(dialog).getByRole('button', { name: 'Use' }))
    expect(onUseSuggestion).toHaveBeenCalledWith(
      expect.objectContaining({
        platform: 'tiktok',
        socialAccountIds: ['tt-1'],
        format: 'tiktok_photo',
      }),
    )
  })

  it('switches the post button to schedule or a draft, which needs none of TikTok’s choices', async () => {
    window.localStorage.setItem(CHAT_KEY, 'conv-1')
    mockApi({ pages: [{ id: 'tt-1', name: 'TikTok One', platform: 'tiktok' }] }, () =>
      chat([turn({ socialAccountIds: ['tt-1'], platform: 'tiktok', format: 'tiktok_photo' })]),
    )
    let body: unknown
    server.use(
      http.get('*/brands/brand-1/tiktok/creator-info', () =>
        HttpResponse.json({
          data: {
            accountId: 'tt-1',
            privacyLevelOptions: ['SELF_ONLY'],
            commentDisabled: false,
            duetDisabled: false,
            stitchDisabled: false,
            maxVideoPostDurationSec: 600,
            canUploadDrafts: true,
          },
        }),
      ),
      http.post('*/brands/brand-1/ai/generations/gen-1/post', async ({ request }) => {
        body = await request.json()
        return HttpResponse.json({ data: { contentId: 'content-1' } }, { status: 201 })
      }),
    )
    const { user } = renderButton('tiktok')
    const dialog = await openDialog(user)
    expect(await within(dialog).findByRole('button', { name: 'Publish now' })).toBeDisabled()
    // No "now or later" switch: the time shows only once the button schedules.
    expect(within(dialog).queryByPlaceholderText('Pick a date and time')).toBeNull()

    const how = within(dialog).getByRole('button', { name: 'Choose how to post' })
    await user.click(how)
    await user.click(await screen.findByText('Post at the date and time you pick'))
    expect(await within(dialog).findByRole('button', { name: 'Schedule' })).toBeDisabled()
    // The picker loads on first use.
    expect(
      await within(dialog).findByPlaceholderText('Pick a date and time', {}, { timeout: 3000 }),
    ).toBeInTheDocument()

    await user.click(how)
    await user.click(await screen.findByText('Save to edit and post later'))
    const draft = await within(dialog).findByRole('button', { name: 'Save draft' })
    expect(within(dialog).queryByPlaceholderText('Pick a date and time')).toBeNull()
    await waitFor(() => expect(draft).toBeEnabled())
    await user.click(draft)
    await waitFor(() => expect(body).toEqual({ intent: 'draft' }))
    expect(await screen.findByText('Draft saved.')).toBeInTheDocument()
  })

  describe('chat conveniences', () => {
    it('keeps a 👍 or 👎', async () => {
      window.localStorage.setItem(CHAT_KEY, 'conv-1')
      let current = turn()
      mockApi({}, () => chat([current]))
      const ratings: unknown[] = []
      server.use(
        http.put('*/brands/brand-1/ai/generations/gen-1/feedback', async ({ request }) => {
          const body = (await request.json()) as { rating: 'up' | 'down' | null }
          ratings.push(body)
          current = turn({ feedback: body.rating })
          return new HttpResponse(null, { status: 204 })
        }),
      )
      const { user } = renderButton()
      const dialog = await openDialog(user)
      await user.click(await within(dialog).findByRole('button', { name: 'Good suggestion' }))
      await waitFor(() => expect(ratings).toEqual([{ rating: 'up' }]))
      await waitFor(() =>
        expect(within(dialog).getByRole('button', { name: 'Good suggestion' })).toHaveAttribute(
          'aria-pressed',
          'true',
        ),
      )
      // The same again takes it back.
      await user.click(within(dialog).getByRole('button', { name: 'Good suggestion' }))
      await waitFor(() => expect(ratings.at(-1)).toEqual({ rating: null }))
    })

    it('saves a picture of the suggestion under its name', async () => {
      window.localStorage.setItem(CHAT_KEY, 'conv-1')
      mockApi({}, () => chat([turn()]))
      server.use(http.get('https://files.test/ai-1', () => HttpResponse.text('png-bytes')))
      Object.assign(URL, { createObjectURL: () => 'blob:saved', revokeObjectURL: vi.fn() })
      const clicked: string[] = []
      const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
        this: HTMLAnchorElement,
      ) {
        clicked.push(`${this.href}|${this.download}`)
      })
      const { user } = renderButton()
      const dialog = await openDialog(user)
      await user.click(await within(dialog).findByRole('button', { name: 'Download ai-1' }))
      await waitFor(() => expect(clicked).toEqual(['blob:saved|ai-1']))
      click.mockRestore()
      Reflect.deleteProperty(URL, 'createObjectURL')
      Reflect.deleteProperty(URL, 'revokeObjectURL')
    })

    it('offers ideas to start a new chat with, and keeps what was typed and not sent', async () => {
      window.localStorage.setItem('socialops.ai-draft.user-1.brand-1.new', 'Bài về cà phê muối')
      mockApi()
      const { user } = renderButton()
      const dialog = await openDialog(user)
      const box = within(dialog).getByLabelText('What do you want to post about?')
      // Back where it was left.
      await waitFor(() => expect(box).toHaveValue('Bài về cà phê muối'))
      const ideas = within(dialog).getByRole('group', { name: 'Ideas to start with' })
      await user.click(
        within(ideas).getByRole('button', { name: 'Edit a short video from the clips I send' }),
      )
      expect(box).toHaveValue('Edit a short video from the clips I send')
      await waitFor(() =>
        expect(window.localStorage.getItem('socialops.ai-draft.user-1.brand-1.new')).toBe(
          'Edit a short video from the clips I send',
        ),
      )
      await user.clear(box)
      await waitFor(() =>
        expect(window.localStorage.getItem('socialops.ai-draft.user-1.brand-1.new')).toBeNull(),
      )
    })

    it('stops the answer with Escape, and searches the chats with Ctrl+K', async () => {
      window.localStorage.setItem(CHAT_KEY, 'conv-1')
      mockApi({}, () =>
        chat([turn({ status: 'running', phase: 'writing', suggestion: null, finishedAt: null })]),
      )
      const stopped: string[] = []
      server.use(
        http.post('*/brands/brand-1/ai/generations/:id/stop', ({ params }) => {
          stopped.push(String(params.id))
          return new HttpResponse(null, { status: 204 })
        }),
      )
      const { user } = renderButton()
      const dialog = await openDialog(user)
      const box = within(dialog).getByLabelText('What do you want to post about?')
      await within(dialog).findByRole('button', { name: 'Stop' })
      box.focus()
      await user.keyboard('{Escape}')
      await waitFor(() => expect(stopped).toEqual(['gen-1']))
      // The assistant is still open: Escape stopped the answer instead.
      expect(dialog).toBeInTheDocument()

      await user.keyboard('{Control>}k{/Control}')
      expect(await within(dialog).findByRole('textbox', { name: 'Search chats…' })).toHaveFocus()
    })

    it('opens the last message for editing with ↑ in an empty box', async () => {
      window.localStorage.setItem(CHAT_KEY, 'conv-1')
      mockApi({}, () => chat([turn()]))
      const { user } = renderButton()
      const dialog = await openDialog(user)
      await within(dialog).findByText('Cold brew is here')
      within(dialog).getByLabelText('What do you want to post about?').focus()
      await user.keyboard('{ArrowUp}')
      expect(await within(dialog).findByRole('textbox', { name: 'Edit message' })).toHaveValue(
        'New cold brew',
      )
    })

    it('sends an edited message in place of it and the turns after, as ChatGPT does', async () => {
      window.localStorage.setItem(CHAT_KEY, 'conv-1')
      let sent = false
      mockApi({}, () =>
        chat(
          sent
            ? [turn({ id: 'gen-3', brief: { topic: 'Iced latte' } })]
            : [turn(), turn({ id: 'gen-2', brief: { topic: 'Shorter please' } })],
        ),
      )
      let body: unknown
      server.use(
        http.post('*/brands/brand-1/ai/generations', async ({ request }) => {
          body = await request.json()
          sent = true
          return HttpResponse.json(
            { data: { id: 'gen-3', conversationId: 'conv-1' } },
            { status: 201 },
          )
        }),
      )
      const { user } = renderButton()
      const dialog = await openDialog(user)
      await within(dialog).findByText('Shorter please')
      await user.click(within(dialog).getAllByRole('button', { name: 'Edit message' })[0]!)
      const box = within(dialog).getByRole('textbox', { name: 'Edit message' })
      await user.clear(box)
      await user.type(box, 'Iced latte')
      await user.click(within(dialog).getByRole('button', { name: 'Send' }))

      await waitFor(() =>
        expect(body).toMatchObject({
          brief: { topic: 'Iced latte' },
          conversationId: 'conv-1',
          replacesGenerationId: 'gen-1',
        }),
      )
      expect(await within(dialog).findByText('Iced latte')).toBeInTheDocument()
      expect(within(dialog).queryByText('Shorter please')).not.toBeInTheDocument()
    })

    it('shows text pasted in an earlier message as its card', async () => {
      window.localStorage.setItem(CHAT_KEY, 'conv-1')
      mockApi({}, () =>
        chat([
          turn({
            attachments: [
              {
                id: 'att-p',
                type: 'document',
                name: 'pasted-20261207101500.txt',
                url: 'https://files.test/pasted',
                fromCustomer: true,
              },
            ],
          }),
        ]),
      )
      server.use(http.get('https://files.test/pasted', () => HttpResponse.text('Menu mùa hè mới')))
      const { user } = renderButton()
      const dialog = await openDialog(user)
      expect(await within(dialog).findByText('Menu mùa hè mới')).toBeInTheDocument()
      expect(within(dialog).getByText('Pasted')).toBeInTheDocument()
    })

    it('offers a way back to the latest message when scrolled up', async () => {
      window.localStorage.setItem(CHAT_KEY, 'conv-1')
      mockApi({}, () => chat([turn()]))
      const { user } = renderButton()
      const dialog = await openDialog(user)
      const list = await within(dialog).findByRole('list', { name: 'Conversation' })
      const scroller = list.parentElement!
      Object.defineProperty(scroller, 'scrollHeight', { configurable: true, value: 2000 })
      Object.defineProperty(scroller, 'clientHeight', { configurable: true, value: 500 })
      scroller.scrollTop = 0
      fireEvent.scroll(scroller)
      const back = await within(dialog).findByRole('button', { name: 'Jump to the latest message' })
      scroller.scrollTo = vi.fn()
      await user.click(back)
      expect(scroller.scrollTo).toHaveBeenCalledWith(expect.objectContaining({ top: 2000 }))
    })
  })

  describe('several chats at once', () => {
    const BOX = 'What do you want to post about?'
    /** Holds every sent message until the test answers it; chats get conv-new-1, conv-new-2... */
    function holdMessages() {
      const sent: Array<{
        topic: string
        conversationId?: string
        answer: (ok?: boolean) => void
      }> = []
      const known = new Map<string, string>()
      server.use(
        http.get('*/brands/brand-1/ai/advisor/conversations', () =>
          HttpResponse.json({
            data: [['conv-1', 'New cold brew'], ...known].map(([id, title]) => ({
              id,
              title,
              lastActivityAt: new Date().toISOString(),
              pending: false,
              pinnedAt: null,
              modes: ['work'],
            })),
          }),
        ),
        http.get('*/brands/brand-1/ai/conversations/:id', ({ params }) => {
          const id = String(params.id)
          if (id === 'conv-1') return HttpResponse.json({ data: chat([turn()]) })
          return HttpResponse.json({
            data: {
              ...chat([turn({ id: `gen-${id}`, brief: { topic: known.get(id)! } })]),
              id,
            },
          })
        }),
        http.post('*/brands/brand-1/ai/generations', async ({ request }) => {
          const body = (await request.json()) as {
            brief: { topic: string }
            conversationId?: string
          }
          const id = `conv-new-${sent.length + 1}`
          const ok = await new Promise<boolean>((resolve) => {
            sent.push({
              topic: body.brief.topic,
              conversationId: body.conversationId,
              answer: (value = true) => resolve(value),
            })
          })
          if (!ok) return HttpResponse.json({ code: 'INTERNAL_ERROR' }, { status: 500 })
          known.set(id, body.brief.topic)
          return HttpResponse.json(
            { data: { id: `gen-${id}`, conversationId: id } },
            { status: 201 },
          )
        }),
      )
      return sent
    }

    it('keeps what is typed while the first message of a new chat is being sent', async () => {
      mockApi()
      const sent = holdMessages()
      const { user } = renderButton()
      const dialog = await openDialog(user)
      const box = within(dialog).getByLabelText(BOX)
      await user.type(box, 'Hello{Enter}')
      await waitFor(() => expect(sent).toHaveLength(1))
      await user.type(box, 'And a caption')
      sent[0]!.answer()
      expect(await within(dialog).findByText('Cold brew is here')).toBeInTheDocument()
      expect(box).toHaveValue('And a caption')
      // The message shows once: its stand-in gave way to the turn.
      const list = within(dialog).getByRole('list', { name: 'Conversation' })
      expect(within(list).getAllByText('Hello')).toHaveLength(1)

      // It belongs to that chat, not to the next new one.
      await user.click(newChatButton(dialog))
      await waitFor(() => expect(box).toHaveValue(''))
      await openList(user, dialog)
      await user.click(await within(dialog).findByRole('button', { name: /^Hello/ }))
      await waitFor(() => expect(box).toHaveValue('And a caption'))
    })

    it('sends in other chats while one is still being sent', async () => {
      mockApi()
      const sent = holdMessages()
      const { user } = renderButton()
      const dialog = await openDialog(user)
      const box = within(dialog).getByLabelText(BOX)
      await user.type(box, 'First{Enter}')
      await user.click(newChatButton(dialog))
      expect(within(dialog).getByText('Get started')).toBeInTheDocument()
      await user.type(box, 'Second{Enter}')
      await openList(user, dialog)
      await user.click(await within(dialog).findByRole('button', { name: /^New cold brew/ }))
      await within(dialog).findByText('Cold brew is here')
      await user.type(box, 'Third{Enter}')
      await waitFor(() =>
        expect(sent.map(({ topic, conversationId }) => [topic, conversationId])).toEqual([
          ['First', undefined],
          ['Second', undefined],
          ['Third', 'conv-1'],
        ]),
      )
      // A new chat still being sent can be opened from the list.
      await openList(user, dialog)
      await user.click(within(dialog).getByRole('button', { name: /^First/ }))
      const list = within(dialog).getByRole('list', { name: 'Conversation' })
      expect(within(list).getByText('First')).toBeInTheDocument()
      expect(within(list).queryByText('Second')).not.toBeInTheDocument()

      // The answer to another chat does not move the customer there.
      sent[1]!.answer()
      await waitFor(() =>
        expect(window.localStorage.getItem('socialops.ai-draft.user-1.brand-1.new')).toBeNull(),
      )
      expect(within(list).getByText('First')).toBeInTheDocument()
      sent[0]!.answer()
      expect(await within(dialog).findByText('Cold brew is here')).toBeInTheDocument()
      await waitFor(() => expect(window.localStorage.getItem(CHAT_KEY)).toBe('conv-new-1'))
    })

    it('gives a message that failed back when its chat is opened, not in the open one', async () => {
      mockApi()
      const sent = holdMessages()
      const { user } = renderButton()
      const dialog = await openDialog(user)
      const box = within(dialog).getByLabelText(BOX)
      await user.type(box, 'First{Enter}')
      await waitFor(() => expect(sent).toHaveLength(1))
      await openList(user, dialog)
      await user.click(await within(dialog).findByRole('button', { name: /^New cold brew/ }))
      await within(dialog).findByText('Cold brew is here')
      await user.type(box, 'Mine')
      sent[0]!.answer(false)
      await openList(user, dialog)
      // The chat whose message could not go says so in the list.
      expect(await within(dialog).findByText('Not sent')).toBeInTheDocument()
      await user.click(within(dialog).getByRole('button', { name: /^First/ }))
      await waitFor(() => expect(box).toHaveValue('First'))
      expect(box).not.toHaveValue('Mine')
      expect(within(dialog).getByRole('button', { name: /Create post/ })).toBeEnabled()
      await openList(user, dialog)
      await user.click(within(dialog).getByRole('button', { name: /^New cold brew/ }))
      await waitFor(() => expect(box).toHaveValue('Mine'))
    })
  })
})
