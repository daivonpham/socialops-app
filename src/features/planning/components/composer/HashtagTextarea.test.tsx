import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { useState } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderRoutes } from '@/test/render'
import { server } from '@/test/server'
import { HashtagTextarea, HashtagTouchingNote } from './HashtagTextarea'

const suggestion = (id: string, name: string, videoCount: number) => ({
  id,
  name,
  viewCount: 1,
  videoCount,
})

describe('HashtagTextarea', () => {
  let asked: string[]
  let picked: string[]
  const onKeyDown = vi.fn()

  beforeEach(() => {
    asked = []
    picked = []
    onKeyDown.mockReset()
    server.use(
      http.get('*/api/hashtags/history', () =>
        HttpResponse.json({ data: [{ name: 'congnghe' }, { name: 'DuLịch' }] }),
      ),
      http.get('*/api/hashtags/suggest', ({ request }) => {
        const query = new URL(request.url).searchParams.get('q')!
        asked.push(query)
        return HttpResponse.json({
          data: query.startsWith('du')
            ? [
                suggestion('7173254419805863963', 'dulich', 3_274_111),
                suggestion('2', 'dulichvietnam', 494_600),
              ]
            : [],
        })
      }),
      http.post('*/api/hashtags/:id/pick', ({ params }) => {
        picked.push(String(params.id))
        return new HttpResponse(null, { status: 204 })
      }),
    )
  })

  function Caption() {
    const [caption, setCaption] = useState('')
    return (
      <>
        <HashtagTextarea
          value={caption}
          aria-label="Caption"
          onChange={(event) => setCaption(event.target.value)}
          onKeyDown={onKeyDown}
        />
        <HashtagTouchingNote caption={caption} onFix={setCaption} />
      </>
    )
  }
  const open = () => {
    renderRoutes([{ path: '/', element: <Caption /> }])
    return screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Caption' })
  }

  it('asks once typing pauses, and puts the hashtag chosen by keyboard in place', async () => {
    const user = userEvent.setup()
    const field = open()
    await user.type(field, 'Go #')
    await new Promise((resolve) => setTimeout(resolve, 500))
    expect(asked).toEqual([])
    await user.keyboard('duli')
    expect(await screen.findByText('3.3M posts')).toBeInTheDocument()
    expect(asked).toEqual(['duli'])
    await user.keyboard('{ArrowDown}{Enter}')
    expect(field.value).toBe('Go #dulichvietnam ')
    expect(field.selectionStart).toBe(field.value.length)
    await waitFor(() => expect(picked).toEqual(['2']))
    await user.type(field, 'now')
    expect(field.value).toBe('Go #dulichvietnam now')
  })

  it('takes a click, and Escape closes the list and leaves the text', async () => {
    const user = userEvent.setup()
    const field = open()
    await user.type(field, '#du')
    await screen.findByText('#dulich')
    await user.keyboard('{Escape}')
    expect(field.value).toBe('#du')
    // With the list closed, Enter is a line break again.
    await user.keyboard('{Enter}')
    expect(field.value).toBe('#du\n')
    await user.type(field, '#du')
    await new Promise((resolve) => setTimeout(resolve, 500))
    await user.click(screen.getByText('#dulich'))
    expect(field.value).toBe('#du\n#dulich ')
    await waitFor(() => expect(picked).toEqual(['7173254419805863963']))
  })

  it('lists the hashtags used before on a bare #, and narrows them while typing', async () => {
    const user = userEvent.setup()
    const field = open()
    await screen.findByRole('button', { name: '#congnghe' })
    await user.click(screen.getByRole('button', { name: 'Hashtag' }))
    expect(field.value).toBe('#')
    expect(field).toHaveFocus()
    expect(await screen.findAllByRole('option')).toHaveLength(2)
    await user.keyboard('dul')
    expect(screen.getAllByRole('option').map((item) => item.textContent)).toEqual(['#DuLịch'])
    await user.keyboard('{Enter}')
    expect(field.value).toBe('#DuLịch ')
    expect(picked).toEqual([])
  })

  it('adds one used before at the caret, completing the one being typed', async () => {
    const user = userEvent.setup()
    const field = open()
    await user.click(await screen.findByRole('button', { name: '#congnghe' }))
    expect(field.value).toBe('#congnghe ')
    await user.type(field, '#du')
    await user.click(screen.getByRole('button', { name: '#DuLịch' }))
    expect(field.value).toBe('#congnghe #DuLịch ')
    // Nothing is offered twice.
    expect(screen.queryByRole('group', { name: 'Recent' })).not.toBeInTheDocument()
  })

  it('offers to set apart hashtags written together', async () => {
    const user = userEvent.setup()
    const field = open()
    await user.type(field, '#a#b')
    await user.click(screen.getByRole('button', { name: 'Set hashtags apart' }))
    expect(field.value).toBe('#a #b')
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })
})
