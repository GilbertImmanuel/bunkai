import { describe, expect, it } from 'vitest'
import {
  historyColumnWidth,
  layoutFor,
  noteColumnWidth,
  resolveLayout,
  type LayoutKind,
} from './layout'

const cases: Array<{ width: number; kind: LayoutKind; history: string; note: string }> = [
  { width: 320, kind: 'phone', history: 'drawer', note: 'sheet' },
  { width: 359, kind: 'phone', history: 'drawer', note: 'sheet' },
  { width: 360, kind: 'phone', history: 'drawer', note: 'sheet' },
  { width: 390, kind: 'phone', history: 'drawer', note: 'sheet' },
  { width: 768, kind: 'phone', history: 'drawer', note: 'sheet' },
  { width: 899, kind: 'phone', history: 'drawer', note: 'sheet' },
  { width: 900, kind: 'tablet', history: 'rail', note: 'sheet' },
  { width: 1024, kind: 'tablet', history: 'rail', note: 'sheet' },
  { width: 1099, kind: 'tablet', history: 'rail', note: 'sheet' },
  { width: 1100, kind: 'compact', history: 'rail', note: 'column' },
  { width: 1200, kind: 'compact', history: 'rail', note: 'column' },
  { width: 1279, kind: 'compact', history: 'rail', note: 'column' },
  { width: 1280, kind: 'desktop', history: 'rail', note: 'column' },
  { width: 1439, kind: 'desktop', history: 'rail', note: 'column' },
  { width: 1440, kind: 'wide', history: 'rail', note: 'column' },
  { width: 1920, kind: 'wide', history: 'rail', note: 'column' },
]

describe('layoutFor', () => {
  it.each(cases)('classifies $width as $kind', ({ width, kind, history, note }) => {
    const layout = layoutFor(width)
    expect(layout.kind).toBe(kind)
    expect(layout.history).toBe(history)
    expect(layout.note).toBe(note)
  })

  it('gives the phone no grid columns and no expandable history', () => {
    const layout = layoutFor(390)
    expect(layout.historyRailWidth).toBe(0)
    expect(layout.noteRailWidth).toBe(0)
    expect(layout.canExpandHistory).toBe(false)
    expect(layout.noteIsColumn).toBe(false)
  })

  it('keeps the history rail expandable from 900 up', () => {
    for (const width of [900, 1099, 1100, 1279, 1280, 1440, 1920]) {
      expect(layoutFor(width).canExpandHistory, `width ${width}`).toBe(true)
    }
  })

  it('opens the history column only from 1280', () => {
    expect(layoutFor(1279).historyOpenByDefault).toBe(false)
    expect(layoutFor(1280).historyOpenByDefault).toBe(true)
  })

  it('opens the note column from 1100', () => {
    expect(layoutFor(1099).noteOpenByDefault).toBe(false)
    expect(layoutFor(1100).noteOpenByDefault).toBe(true)
  })

  it('widens the note column at 1440', () => {
    expect(layoutFor(1439).noteWidth).toBe(300)
    expect(layoutFor(1440).noteWidth).toBe(320)
  })

  it('falls back to the desktop layout for a non-finite width', () => {
    expect(layoutFor(Number.NaN).kind).toBe('desktop')
    expect(layoutFor(Number.POSITIVE_INFINITY).kind).toBe('desktop')
  })
})

describe('resolveLayout', () => {
  const open = { history: 'open', note: 'open' } as const
  const collapsed = { history: 'collapsed', note: 'collapsed' } as const

  it('uses the defaults when nothing is stored', () => {
    expect(resolveLayout(390, null)).toMatchObject({ historyOpen: false, noteOpen: false })
    expect(resolveLayout(1024, null)).toMatchObject({ historyOpen: false, noteOpen: false })
    expect(resolveLayout(1200, null)).toMatchObject({ historyOpen: false, noteOpen: true })
    expect(resolveLayout(1280, null)).toMatchObject({ historyOpen: true, noteOpen: true })
  })

  it('never opens the phone drawer or sheet on entry', () => {
    expect(resolveLayout(390, open)).toMatchObject({ historyOpen: false, noteOpen: false })
  })

  it('never opens the breakdown sheet on entry at tablet width', () => {
    expect(resolveLayout(1024, open)).toMatchObject({ historyOpen: true, noteOpen: false })
  })

  it('honours a collapsed preference at desktop width', () => {
    expect(resolveLayout(1280, collapsed)).toMatchObject({ historyOpen: false, noteOpen: false })
  })

  it('honours an open preference at desktop width', () => {
    expect(resolveLayout(1440, open)).toMatchObject({ historyOpen: true, noteOpen: true })
  })
})

describe('column widths', () => {
  it('collapses the history to a rail, then to nothing on phone', () => {
    expect(historyColumnWidth(layoutFor(1280), true)).toBe(240)
    expect(historyColumnWidth(layoutFor(1280), false)).toBe(56)
    expect(historyColumnWidth(layoutFor(390), true)).toBe(0)
  })

  it('keeps a sheet in the rail slot and expands only a column', () => {
    expect(noteColumnWidth(layoutFor(1024), true)).toBe(44)
    expect(noteColumnWidth(layoutFor(1200), true)).toBe(300)
    expect(noteColumnWidth(layoutFor(1440), true)).toBe(320)
    expect(noteColumnWidth(layoutFor(1200), false)).toBe(44)
    expect(noteColumnWidth(layoutFor(390), true)).toBe(0)
  })
})
