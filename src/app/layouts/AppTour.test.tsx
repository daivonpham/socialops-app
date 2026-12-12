import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { AppTour } from './AppTour'

describe('AppTour', () => {
  it('leaves out steps whose part of the screen is not shown', async () => {
    const onClose = vi.fn()
    // jsdom lays nothing out, so every marked element counts as off screen.
    render(
      <>
        <div data-tour="workspace">Workspace</div>
        <AppTour open onClose={onClose} />
      </>,
    )

    expect(await screen.findByText('Welcome to SocialOps')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(await screen.findByText("You're all set!")).toBeInTheDocument()
    expect(screen.getByRole('button', { name: "Let's go" })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Skip' })).not.toBeInTheDocument()
  })

  it('closes when skipped', async () => {
    const onClose = vi.fn()
    render(<AppTour open onClose={onClose} />)

    await userEvent.click(await screen.findByRole('button', { name: 'Skip' }))
    expect(onClose).toHaveBeenCalledOnce()
  })
})
