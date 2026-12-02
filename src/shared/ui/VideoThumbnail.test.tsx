import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { VideoThumbnail } from './VideoThumbnail'

describe('VideoThumbnail', () => {
  it('opens the full player when clicked', async () => {
    render(<VideoThumbnail src="https://files.test/v.mp4" name="v.mp4" />)
    expect(document.querySelector('video[controls]')).toBeNull()
    fireEvent.click(screen.getByRole('button'))
    await waitFor(() =>
      expect(document.querySelector('video[controls]')).toHaveAttribute(
        'src',
        'https://files.test/v.mp4',
      ),
    )
  })
})
