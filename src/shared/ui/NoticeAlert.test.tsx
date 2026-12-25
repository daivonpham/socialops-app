import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AuthContext } from '@/shared/auth'
import { NoticeAlert } from '@/shared/ui'
import { authValue, testUser } from '@/test/render'

const notice = (noticeKey: string, tone: 'info' | 'warning' = 'warning', userId = 'user-1') => (
  <AuthContext.Provider value={authValue({ user: { ...testUser, id: userId } })}>
    <NoticeAlert noticeKey={noticeKey} tone={tone} title="Something to know" />
  </AuthContext.Provider>
)
const shown = () => screen.queryByText('Something to know') !== null
const close = () => screen.getByRole('button', { name: 'Close notice' })

describe('NoticeAlert', () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('stays closed after leaving the page, for the person who closed it', async () => {
    const { unmount } = render(notice('a'))
    await userEvent.click(close())
    expect(shown()).toBe(false)
    unmount()
    const again = render(notice('a'))
    expect(shown()).toBe(false)
    again.unmount()
    render(notice('a', 'warning', 'user-2'))
    expect(shown()).toBe(true)
  })

  it('shows again in place when the situation changes', async () => {
    const { rerender } = render(notice('a'))
    await userEvent.click(close())
    rerender(notice('b'))
    expect(shown()).toBe(true)
  })

  it.each([
    ['warning', 3],
    ['info', 90],
  ] as const)('tells a %s again after %i days', (tone, days) => {
    vi.useFakeTimers({ toFake: ['Date'] })
    const { unmount } = render(notice('a', tone))
    fireEvent.click(close())
    unmount()
    vi.setSystemTime(Date.now() + days * 86_400_000 - 1_000)
    const early = render(notice('a', tone))
    expect(shown()).toBe(false)
    early.unmount()
    vi.setSystemTime(Date.now() + 2_000)
    render(notice('a', tone))
    expect(shown()).toBe(true)
  })

  it('still closes when the browser refuses to store it', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    render(notice('a'))
    await userEvent.click(close())
    expect(shown()).toBe(false)
  })
})
