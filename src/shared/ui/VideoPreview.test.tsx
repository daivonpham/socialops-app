import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { VideoPreview } from './VideoPreview'

describe('VideoPreview', () => {
  it('offers no controls for a video the platform will not let play here', () => {
    const { container } = render(<VideoPreview src="https://cdn.test/reel.mp4" poster="/c.jpg" />)
    expect(screen.getAllByRole('button')).toHaveLength(1)
    fireEvent.error(container.querySelector('video')!)
    expect(screen.queryByRole('button')).toBeNull()
    expect(screen.queryByRole('slider')).toBeNull()
    expect(container.querySelector('video')).toHaveAttribute('poster', '/c.jpg')
  })
})
