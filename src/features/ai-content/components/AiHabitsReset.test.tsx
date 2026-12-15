import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it } from 'vitest'
import { renderRoutes } from '@/test/render'
import { server } from '@/test/server'
import { i18n } from '@/shared/i18n'
import { AiHabitsReset } from './AiHabitsReset'

describe('AiHabitsReset', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('vi-VN')
  })

  it('forgets what the AI learned only after the person confirms', async () => {
    let calls = 0
    server.use(
      http.delete('*/brands/brand-1/ai/habits', () => {
        calls += 1
        return new HttpResponse(null, { status: 204 })
      }),
    )
    renderRoutes([{ path: '/', element: <AiHabitsReset brandId="brand-1" /> }])

    await userEvent.click(screen.getByRole('button', { name: /Đặt lại những gì AI đã học/ }))
    expect(calls).toBe(0)
    await userEvent.click(await screen.findByRole('button', { name: 'Đặt lại' }))

    expect(
      await screen.findByText('Đã đặt lại. AI sẽ học lại từ những lần dùng tiếp theo.'),
    ).toBeInTheDocument()
    await waitFor(() => expect(calls).toBe(1))
  })

  it('says so when the reset fails', async () => {
    server.use(
      http.delete('*/brands/brand-1/ai/habits', () =>
        HttpResponse.json({ error: { code: 'INTERNAL_ERROR' } }, { status: 500 }),
      ),
    )
    renderRoutes([{ path: '/', element: <AiHabitsReset brandId="brand-1" /> }])

    await userEvent.click(screen.getByRole('button', { name: /Đặt lại những gì AI đã học/ }))
    await userEvent.click(await screen.findByRole('button', { name: 'Đặt lại' }))

    expect(await screen.findByRole('button', { name: 'Đặt lại' })).toBeInTheDocument()
  })
})
