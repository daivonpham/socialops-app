import { fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderRoutes } from '@/test/render'
import { server } from '@/test/server'
import { i18n } from '@/shared/i18n'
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
  fullness: turns.length / 20,
})

function mockApi(availability: Partial<AdvisorAvailability> = {}) {
  const asked: unknown[] = []
  let turns: AdvisorTurn[] = []
  server.use(
    http.get('*/brands/brand-1/ai/advisor/availability', () =>
      HttpResponse.json({ data: { ...AVAILABLE, ...availability } }),
    ),
    http.get('*/brands/brand-1/ai/advisor/conversations', () =>
      HttpResponse.json({ data: turns.length ? [conversation(turns)] : [] }),
    ),
    http.get('*/brands/brand-1/ai/advisor/conversations/chat-1', () =>
      HttpResponse.json({ data: conversation(turns) }),
    ),
    http.post('*/brands/brand-1/ai/advisor/messages', async ({ request }) => {
      const body = (await request.json()) as { message: string }
      asked.push(body)
      turns = [...turns, answered({ id: `turn-${turns.length + 1}`, question: body.message })]
      return HttpResponse.json({ data: { id: 'turn-1', conversationId: 'chat-1' } })
    }),
  )
  return { asked }
}

function renderLauncher(content?: { available: boolean }) {
  const openContent = vi.fn()
  const onAppLink = vi.fn()
  const onWritePost = vi.fn()
  renderRoutes([
    {
      path: '/',
      element: (
        <AiAdvisorProvider brandId="brand-1" onAppLink={onAppLink} onWritePost={onWritePost}>
          <AssistantLauncher
            content={
              content
                ? { available: content.available, isOpen: false, open: openContent }
                : undefined
            }
          />
        </AiAdvisorProvider>
      ),
    },
  ])
  return { openContent, onAppLink, onWritePost, user: userEvent.setup() }
}

describe('AI advisor', () => {
  beforeEach(() => {
    i18n.changeLanguage('en-US')
    window.localStorage.clear()
  })

  it('asks which AI to open when both are there', async () => {
    mockApi()
    const { user, openContent } = renderLauncher({ available: true })
    // Until the advisor's state arrives, the robot opens the content AI alone.
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'AI assistant' })).toHaveAttribute(
        'aria-haspopup',
        'menu',
      ),
    )
    await user.click(screen.getByRole('button', { name: 'AI assistant' }))
    await user.click(await screen.findByRole('menuitem', { name: /Write content/ }))
    expect(openContent).toHaveBeenCalled()
  })

  it('opens the advisor at once when the content AI is not open to this person', async () => {
    mockApi()
    const { user } = renderLauncher({ available: false })
    await user.click(await screen.findByRole('button', { name: 'AI assistant' }))
    expect(await screen.findByText('How can I help?')).toBeInTheDocument()
  })

  it('stays hidden when neither AI is open to this person', async () => {
    mockApi({ enabled: false })
    renderLauncher({ available: false })
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'AI assistant' })).not.toBeInTheDocument(),
    )
  })

  it('sends a question with the screen open, shows the answer and its actions', async () => {
    const { asked } = mockApi()
    const { user, onAppLink, onWritePost } = renderLauncher({ available: false })
    await user.click(await screen.findByRole('button', { name: 'AI assistant' }))
    await user.type(await screen.findByLabelText('Ask the advisor…'), 'How do I schedule a post?')
    await user.keyboard('{Enter}')
    expect(await screen.findByText('Morning coffee')).toBeInTheDocument()
    expect(asked[0]).toMatchObject({ message: 'How do I schedule a post?', screen: '/' })

    await user.click(screen.getByRole('link', { name: 'Planning' }))
    expect(onAppLink).toHaveBeenCalledWith('/platforms/facebook/planning')
    await user.click(screen.getByRole('button', { name: 'Write this post' }))
    expect(onWritePost).toHaveBeenCalledWith('Morning coffee\n\nA post about the first cup')
  })

  it('fills in the suggested follow-up with Tab', async () => {
    mockApi()
    const { user } = renderLauncher({ available: false })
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
    const { user } = renderLauncher({ available: false })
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
    const { user } = renderLauncher({ available: false })
    await user.click(await screen.findByRole('button', { name: 'AI assistant' }))
    await user.type(await screen.findByLabelText('Ask the advisor…'), 'Hello{Enter}')
    await screen.findByText('Morning coffee')

    await user.click(screen.getByRole('button', { name: 'Hello', expanded: false }))
    expect(await screen.findByLabelText('Search chats…')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Actions for Hello' }))
    await user.click(screen.getByRole('menuitem', { name: 'Delete' }))
    expect(screen.getByRole('menuitem', { name: 'Pin' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Delete chat' }))
    await waitFor(() => expect(deleted).toBe('chat-1'))
  })
})
