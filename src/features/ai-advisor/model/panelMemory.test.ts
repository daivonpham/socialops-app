import { describe, expect, it } from 'vitest'
import {
  fitRect,
  PANEL_MIN_HEIGHT,
  PANEL_MIN_WIDTH,
  readLayout,
  rememberLayout,
} from './panelMemory'

describe('panel memory', () => {
  it('keeps a panel inside the window and at least its minimum size', () => {
    const viewport = { width: 1200, height: 800 }
    expect(fitRect({ x: 1100, y: -50, width: 100, height: 100 }, viewport)).toEqual({
      x: 1200 - PANEL_MIN_WIDTH - 8,
      y: 8,
      width: PANEL_MIN_WIDTH,
      height: PANEL_MIN_HEIGHT,
    })
  })

  it('remembers the layout per person and ignores what it cannot read', () => {
    rememberLayout('u1', {
      mode: 'dock',
      rect: { x: 1, y: 2, width: 400, height: 500 },
      dockWidth: 480,
    })
    expect(readLayout('u1')).toEqual({
      mode: 'dock',
      rect: { x: 1, y: 2, width: 400, height: 500 },
      dockWidth: 480,
    })
    window.localStorage.setItem('socialops.advisor-layout.u2', '{nonsense')
    expect(readLayout('u2').mode).toBe('float')
  })
})
