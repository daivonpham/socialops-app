import { fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { delay, http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderRoutes } from '@/test/render'
import { server } from '@/test/server'
import { i18n } from '@/shared/i18n'
import type { AiAvailability } from '@/features/ai-content'
import type { AdvisorAvailability, AdvisorConversation, AdvisorTurn } from '../api'
import { AiAdvisorProvider } from './AdvisorProvider'
import { AssistantLauncher } from './AssistantLauncher'

const AVAILABLE: AdvisorAvailability = {
  enabled: true,
  canRead: true,
  webSearch: false,
  creditsRemaining: 40,
  creditsTotal: 50,
  creditsResetAt: '2027-01-01T00:00:00.000Z',
  readCredits: 1,
  searchCredits: 1,
  freeLeftToday: 50,
  historyDays: 30,
}

/** The content AI's state: whether this person may make posts here. */
const content = (open: boolean): AiAvailability => ({
  enabled: open,
  canGenerate: open,
  canPublishDirect: true,
  canManageChannels: true,
  pages: [{ id: 'page-a', name: 'Page A', platform: 'facebook' }],
  unpostablePages: [],
  hasProfile: true,
  needsOnboarding: false,
  historyDays: 30,
  creditsRemaining: null,
  creditsTotal: null,
  creditsResetAt: '2027-01-01T00:00:00.000Z',
})

const answered = (overrides: Partial<AdvisorTurn> = {}): AdvisorTurn => ({
  id: 'turn-1',
  status: 'succeeded',
  question: 'How do I schedule a post?',
  files: [],
  answer: 'Open [Planning](/platforms/facebook/planning) and pick a time.',
  followUps: ['Which time is best?'],
  postIdeas: [{ title: 'Morning coffee', brief: 'A post about the first cup' }],
  sources: [],
  credits: 0,
  errorCode: null,
  feedback: null,
  createdAt: '2026-12-20T08:00:00.000Z',
  ...overrides,
})

const conversation = (turns: AdvisorTurn[]): AdvisorConversation => ({
  id: 'chat-1',
  title: turns[0]?.question ?? 'New chat',
  lastActivityAt: '2026-12-20T08:00:00.000Z',
  pending: false,
  pinnedAt: null,
  turns,
  contentTurns: [],
  fullness: turns.length / 20,
})

function mockApi(availability: Partial<AdvisorAvailability> = {}, canWork = false) {
  const asked: unknown[] = []
  let turns: AdvisorTurn[] = []
  server.use(
    http.get('*/brands/brand-1/ai/advisor/availability', () =>
      HttpResponse.json({ data: { ...AVAILABLE, ...availability } }),
    ),
    http.get('*/brands/brand-1/ai/availability', () =>
      HttpResponse.json({ data: content(canWork) }),
    ),
    http.get('*/brands/brand-1/ai/templates', () => HttpResponse.json({ data: [] })),
    http.get('*/brands/brand-1/ai/conversations', () => HttpResponse.json({ data: [] })),
    // The same chat as seen by making posts: none made in it here.
    http.get('*/brands/brand-1/ai/conversations/:id', ({ params }) =>
      HttpResponse.json({
        data: {
          id: String(params.id),
          title: 'Ideas?',
          lastActivityAt: '2026-12-20T08:00:00.000Z',
          pending: false,
          pinnedAt: null,
          turns: [],
        },
      }),
    ),
    http.get('*/brands/brand-1/ai/advisor/conversations', () =>
      HttpResponse.json({
        data: turns.length ? [{ ...conversation(turns), modes: ['chat'] }] : [],
      }),
    ),
    http.get('*/brands/brand-1/ai/advisor/conversations/chat-1', () =>
      HttpResponse.json({ data: conversation(turns) }),
    ),
    http.post('*/brands/brand-1/ai/advisor/messages', async ({ request }) => {
      const body = (await request.json()) as { message: string }
      asked.push(body)
      await delay(50)
      turns = [...turns, answered({ id: `turn-${turns.length + 1}`, question: body.message })]
      return HttpResponse.json({ data: { id: 'turn-1', conversationId: 'chat-1' } })
    }),
  )
  return { asked }
}

function renderLauncher() {
  const onAppLink = vi.fn()
  renderRoutes([
    {
      path: '/',
      element: (
        <AiAdvisorProvider
          brandId="brand-1"
          platform="facebook"
          onAppLink={onAppLink}
          onOpenContent={vi.fn()}
          onUseSuggestion={vi.fn()}
          onCreated={vi.fn()}
        >
          <AssistantLauncher />
        </AiAdvisorProvider>
      ),
    },
  ])
  return { onAppLink, user: userEvent.setup() }
}

describe('AI advisor', () => {
  beforeEach(() => {
    i18n.changeLanguage('en-US')
    window.localStorage.clear()
  })

  it('opens one panel at once, with a choice of chat or making posts when both are open', async () => {
    mockApi({}, true)
    const { user } = renderLauncher()
    await user.click(await screen.findByRole('button', { name: 'AI assistant' }))
    expect(await screen.findByRole('radiogroup', { name: 'Mode' })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: /Chat/ })).toBeChecked()
  })

  it('shows no choice of mode when this person may not make posts', async () => {
    mockApi()
    const { user } = renderLauncher()
    await user.click(await screen.findByRole('button', { name: 'AI assistant' }))
    expect(await screen.findByText('How can I help?')).toBeInTheDocument()
    expect(screen.queryByRole('radiogroup', { name: 'Mode' })).not.toBeInTheDocument()
  })

  it('stays hidden when neither AI is open to this person', async () => {
    mockApi({ enabled: false })
    renderLauncher()
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'AI assistant' })).not.toBeInTheDocument(),
    )
  })

  it('sends a question with the screen open, shows the answer and its actions', async () => {
    const { asked } = mockApi()
    const { user, onAppLink } = renderLauncher()
    await user.click(await screen.findByRole('button', { name: 'AI assistant' }))
    await user.type(await screen.findByLabelText('Ask the advisor…'), 'How do I schedule a post?')
    await user.keyboard('{Enter}')
    expect(await screen.findByText('Morning coffee')).toBeInTheDocument()
    expect(asked[0]).toMatchObject({ message: 'How do I schedule a post?', screen: '/' })

    await user.click(screen.getByRole('link', { name: 'Planning' }))
    expect(onAppLink).toHaveBeenCalledWith('/platforms/facebook/planning')
    // Making posts is not open to this person, so an idea offers no way to write it.
    expect(screen.queryByRole('button', { name: 'Write this post' })).not.toBeInTheDocument()
  })

  it('takes a post idea into making posts, with the idea in the box', async () => {
    mockApi({}, true)
    const { user } = renderLauncher()
    await user.click(await screen.findByRole('button', { name: 'AI assistant' }))
    await user.type(await screen.findByLabelText('Ask the advisor…'), 'Ideas?{Enter}')
    await user.click(await screen.findByRole('button', { name: 'Write this post' }))
    expect(screen.getByRole('radio', { name: /Create content/ })).toBeChecked()
    expect(
      screen.getByDisplayValue(/Morning coffee\s+A post about the first cup/),
    ).toBeInTheDocument()
  })

  it('fills in the suggested follow-up with Tab', async () => {
    mockApi()
    const { user } = renderLauncher()
    await user.click(await screen.findByRole('button', { name: 'AI assistant' }))
    const box = await screen.findByLabelText('Ask the advisor…')
    await user.type(box, 'Hello{Enter}')
    await screen.findByText('Morning coffee')
    box.focus()
    await user.keyboard('{Tab}')
    expect(box).toHaveValue('Which time is best?')
  })

  it('turns long pasted text into a card sent with the question, and keeps short text in the box', async () => {
    const { asked } = mockApi()
    const created: Array<{ name: string; mimeType: string }> = []
    server.use(
      http.post('*/brands/brand-1/ai/advisor/attachments', async ({ request }) => {
        created.push((await request.json()) as { name: string; mimeType: string })
        return HttpResponse.json(
          { data: { id: 'att-1', uploadUrl: 'https://upload.test/att-1' } },
          { status: 201 },
        )
      }),
      http.put('https://upload.test/:id', () => new HttpResponse(null, { status: 200 })),
      http.post('*/brands/brand-1/ai/advisor/attachments/:id/finalize', ({ params }) =>
        HttpResponse.json({
          data: { id: String(params.id), type: 'document', name: 'pasted.txt', url: 'https://f/p' },
        }),
      ),
    )
    Object.assign(URL, { createObjectURL: () => 'blob:preview', revokeObjectURL: vi.fn() })
    const { user } = renderLauncher()
    await user.click(await screen.findByRole('button', { name: 'AI assistant' }))
    const box = await screen.findByLabelText('Ask the advisor…')
    const clipboard = (text: string) => ({
      clipboardData: { files: [], items: [], getData: () => text },
    })

    expect(fireEvent.paste(box, clipboard('Cold brew'))).toBe(true)
    expect(
      fireEvent.paste(box, clipboard(`Report\n${'Reach went up this week. '.repeat(60)}`)),
    ).toBe(false)
    await waitFor(() => expect(screen.getByText('Pasted')).toBeInTheDocument())
    await waitFor(() => expect(created[0]).toMatchObject({ mimeType: 'text/plain' }))
    expect(created[0]!.name).toMatch(/^pasted-\d{14}\.txt$/)

    await user.type(box, 'Sum this up')
    await waitFor(() => expect(screen.getByRole('button', { name: 'Send' })).toBeEnabled())
    await user.click(screen.getByRole('button', { name: 'Send' }))
    await waitFor(() =>
      expect(asked[0]).toMatchObject({ message: 'Sum this up', attachmentIds: ['att-1'] }),
    )
  })

  it('lists the chats in the panel, and asks before deleting one with the choices still shown', async () => {
    mockApi()
    let deleted = ''
    server.use(
      http.delete('*/brands/brand-1/ai/advisor/conversations/:id', ({ params }) => {
        deleted = String(params.id)
        return new HttpResponse(null, { status: 204 })
      }),
    )
    const { user } = renderLauncher()
    await user.click(await screen.findByRole('button', { name: 'AI assistant' }))
    await user.type(await screen.findByLabelText('Ask the advisor…'), 'Hello{Enter}')
    await screen.findByText('Morning coffee')

    await user.click(screen.getByRole('button', { name: 'Hello', expanded: false }))
    expect(await screen.findByLabelText('Search chats…')).toBeInTheDocument()
    // The chat was used to ask, so it is tagged as a chat.
    expect(screen.getByRole('button', { name: /^Hello\s*Chat/ })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Actions for Hello' }))
    await user.click(screen.getByRole('menuitem', { name: 'Delete' }))
    expect(screen.getByRole('menuitem', { name: 'Pin' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Delete chat' }))
    await waitFor(() => expect(deleted).toBe('chat-1'))
  })

  it('has the robot say it is working, then that the answer is ready, and opens that chat', async () => {
    mockApi()
    let done = false
    const turn = () =>
      done
        ? answered()
        : answered({ status: 'running', answer: null, followUps: [], postIdeas: [] })
    const chat = () => ({ ...conversation([turn()]), pending: !done })
    server.use(
      http.get('*/brands/brand-1/ai/advisor/conversations', () =>
        HttpResponse.json({ data: [{ ...chat(), modes: ['chat'] }] }),
      ),
      http.get('*/brands/brand-1/ai/advisor/conversations/chat-1', () =>
        HttpResponse.json({ data: chat() }),
      ),
    )
    const { user } = renderLauncher()
    expect(await screen.findByText("Hang on, I'm on it")).toBeInTheDocument()
    done = true
    await user.click(
      await screen.findByRole('button', { name: /Your answer is ready!/ }, { timeout: 5000 }),
    )
    expect(await screen.findByText('Morning coffee')).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Close' }))
    // Seen, so the robot has nothing more to say.
    expect(await screen.findByRole('button', { name: 'AI assistant' })).toBeInTheDocument()
    expect(screen.queryByText('Your answer is ready!')).not.toBeInTheDocument()
  })

  it('keeps what was typed when closed, with no way to minimise', async () => {
    mockApi()
    const { user } = renderLauncher()
    await user.click(await screen.findByRole('button', { name: 'AI assistant' }))
    const box = await screen.findByLabelText('Ask the advisor…')
    await user.type(box, 'Half a question')
    expect(screen.queryByRole('button', { name: 'Minimize' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Close' }))
    expect(box).not.toBeVisible()
    await user.click(await screen.findByRole('button', { name: 'AI assistant' }))
    expect(box).toBeVisible()
    expect(box).toHaveValue('Half a question')
  })

  it('shows the same Credits in both modes once an answer has taken some', async () => {
    mockApi({}, true)
    let left = 40
    server.use(
      http.get('*/brands/brand-1/ai/availability', () =>
        HttpResponse.json({
          data: { ...content(true), creditsRemaining: left, creditsTotal: 50 },
        }),
      ),
    )
    const { user } = renderLauncher()
    await user.click(await screen.findByRole('button', { name: 'AI assistant' }))
    const box = await screen.findByLabelText('Ask the advisor…')
    left = 39
    await user.type(box, 'Hello{Enter}')
    await screen.findByText('Morning coffee')
    await user.click(screen.getByRole('radio', { name: /Create content/ }))
    expect(await screen.findByText('39/50 Credits')).toBeInTheDocument()
  })
})
