import { describe, expect, it } from 'vitest'
import { withDateSlashes } from './DateRangePicker'

describe('withDateSlashes', () => {
  it('lays eight typed digits out as a day', () => {
    expect(withDateSlashes('12122026', true)).toBe('12/12/2026')
    expect(withDateSlashes('12122026', false)).toBe('12/12/2026')
  })

  it('adds the slash after the day and the month typed at the end', () => {
    expect(withDateSlashes('16', true)).toBe('16/')
    expect(withDateSlashes('16/01', true)).toBe('16/01/')
  })

  it('leaves the text alone when the caret is elsewhere or the day is being cut', () => {
    expect(withDateSlashes('16', false)).toBe('16')
    expect(withDateSlashes('1/12/2026', true)).toBe('1/12/2026')
    expect(withDateSlashes('16/01/202', true)).toBe('16/01/202')
  })
})
