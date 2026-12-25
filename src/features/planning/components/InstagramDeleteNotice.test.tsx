import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderRoutes } from '@/test/render'
import { InstagramDeleteNotice } from './InstagramDeleteNotice'

describe('InstagramDeleteNotice', () => {
  afterEach(() => vi.restoreAllMocks())

  const show = (postUrl?: string) => {
    const onClose = vi.fn()
    const open = vi.spyOn(window, 'open').mockReturnValue(null)
    renderRoutes([
      {
        path: '/',
        element: (
          <InstagramDeleteNotice open accountName="@cafe" postUrl={postUrl} onClose={onClose} />
        ),
      },
    ])
    return { open, onClose }
  }

  it('says where to delete the post and opens it there', async () => {
    const { open, onClose } = show('https://www.instagram.com/p/1/')
    expect(await screen.findByText('Open the post as @cafe.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /Open on Instagram/ }))
    expect(open).toHaveBeenCalledWith(
      'https://www.instagram.com/p/1/',
      '_blank',
      'noopener,noreferrer',
    )
    expect(onClose).toHaveBeenCalled()
  })

  it('opens Instagram itself when the post has no link', async () => {
    const { open } = show()
    await userEvent.click(await screen.findByRole('button', { name: /Open on Instagram/ }))
    expect(open.mock.calls[0]?.[0]).toBe('https://www.instagram.com/')
  })
})
