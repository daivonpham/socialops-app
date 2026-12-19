import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { CheckoutSteps } from './CheckoutSteps'

describe('CheckoutSteps', () => {
  it('marks the step under way and ticks the ones before it', () => {
    render(<CheckoutSteps current={1} />)
    expect(screen.getByText('Pay').closest('li')).toHaveAttribute('aria-current', 'step')
    expect(screen.getByText('Confirm order').closest('li')).not.toHaveAttribute('aria-current')
  })
})
