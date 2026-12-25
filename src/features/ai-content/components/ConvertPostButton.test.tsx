import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { AiAvailability, AiGeneration } from '../api'
import { ConvertPostButton } from './ConvertPostButton'

const page = (id: string, platform: string) =>
  ({ id, name: `Account ${id}`, platform }) as AiAvailability['pages'][number]

function show(pages: AiAvailability['pages'], disabled = false) {
  const onConvert = vi.fn()
  render(
    <ConvertPostButton
      turn={{ platform: 'facebook' } as AiGeneration}
      pages={pages}
      disabled={disabled}
      onConvert={onConvert}
    />,
  )
  return onConvert
}
const confirm = () => screen.getAllByRole('button').at(-1)!

describe('taking a post to another network', () => {
  it('is not offered without an account on another network [R11]', () => {
    show([page('f1', 'facebook'), page('f2', 'facebook')])
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('uses the only account there is [R11]', async () => {
    const onConvert = show([page('f1', 'facebook'), page('i1', 'instagram')])
    await userEvent.click(screen.getByRole('button'))
    await userEvent.click(confirm())
    expect(onConvert).toHaveBeenCalledWith('instagram', ['i1'])
  })

  it('waits for a choice between several accounts [R11]', async () => {
    const onConvert = show([
      page('f1', 'facebook'),
      page('i1', 'instagram'),
      page('i2', 'instagram'),
    ])
    await userEvent.click(screen.getByRole('button'))
    expect(confirm()).toBeDisabled()
    await userEvent.click(screen.getByText('Account i2'))
    await userEvent.click(confirm())
    expect(onConvert).toHaveBeenCalledWith('instagram', ['i2'])
  })
})
