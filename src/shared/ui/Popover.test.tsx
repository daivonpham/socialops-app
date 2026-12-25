import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { Popover } from '@/shared/ui'

it('closes on Escape, gives the focus back and leaves what is behind it open', async () => {
  const behind = vi.fn()
  const changed = vi.fn()
  render(
    <div onKeyDown={behind}>
      <Popover content={<button type="button">Inside</button>} onOpenChange={changed}>
        <button type="button">Accounts</button>
      </Popover>
    </div>,
  )
  const trigger = screen.getByRole('button', { name: 'Accounts' })
  await userEvent.click(trigger)
  await userEvent.click(await screen.findByRole('button', { name: 'Inside' }))
  await userEvent.keyboard('{Escape}')
  expect(changed).toHaveBeenLastCalledWith(false)
  await waitFor(() => expect(trigger).toHaveFocus())
  expect(trigger).not.toHaveClass('control-active')
  expect(behind).not.toHaveBeenCalled()
})
