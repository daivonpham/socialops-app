import { describe, expect, it } from 'vitest'
import {
  activeHashtag,
  formatPostCount,
  hashtagParts,
  hasTouchingHashtag,
  insertHashtag,
  setHashtagsApart,
} from './hashtag'

describe('hashtags in a caption', () => {
  it('finds the hashtag at the caret', () => {
    expect(activeHashtag('Đi #dulịch nhé', 6)).toEqual({ start: 3, end: 10, query: 'du' })
    expect(activeHashtag('Đi #du', 6)?.query).toBe('du')
    expect(activeHashtag('Đi #du nhé', 10)).toBeNull()
    expect(activeHashtag('Đi', 2)).toBeNull()
  })

  it('puts the chosen hashtag in, with one space after and room before', () => {
    const put = (text: string, caret: number) =>
      insertHashtag(text, activeHashtag(text, caret)!, 'dulich')
    expect(put('Đi #du', 6)).toEqual({ text: 'Đi #dulich ', caret: 11 })
    expect(put('Đi #du nhé', 6)).toEqual({ text: 'Đi #dulich nhé', caret: 11 })
    expect(put('#dalat#du', 9)).toEqual({ text: '#dalat #dulich ', caret: 15 })
  })

  it('marks only hashtags that stand apart', () => {
    const marked = (text: string) =>
      hashtagParts(text).flatMap((part) => (part.hashtag ? [part.text] : []))
    expect(marked('#dulich #ĐàLạt\n#vn🇻🇳 C# a#b #x, https://a.vn/#y')).toEqual([
      '#dulich',
      '#ĐàLạt',
      '#vn🇻🇳',
    ])
    expect(
      hashtagParts('a #b c')
        .map((part) => part.text)
        .join(''),
    ).toBe('a #b c')
  })

  it('sets apart hashtags that touch something, and nothing else', () => {
    expect(setHashtagsApart('Đi #dulich#dalat#sapa')).toBe('Đi #dulich #dalat #sapa')
    expect(setHashtagsApart('#a, #b,#c. #d!')).toBe('#a #b #c #d !')
    const fine = 'Học C# (#code) ở https://a.vn/x#y. Hết, #dulich #dalat'
    expect(hasTouchingHashtag(fine)).toBe(false)
    expect(setHashtagsApart(fine)).toBe(fine)
    expect(hasTouchingHashtag('#a#b')).toBe(true)
    expect(hasTouchingHashtag(setHashtagsApart('#a#b, #c!'))).toBe(false)
  })

  it.each([
    [494_600, '494.6K'],
    [45_000_000, '45.0M'],
    [3_700_000_000, '3.7B'],
    [999_960, '1.0M'],
    [83, '83'],
  ])('writes %d posts as TikTok does', (count, label) => expect(formatPostCount(count)).toBe(label))
})
