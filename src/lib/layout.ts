import type { PanelState } from './data/types'

/**
 * The single breakpoint contract for the app.
 *
 * `App.svelte` measures the width, calls `layoutFor`, and writes the kind to
 * `<html data-layout="...">`. Components and CSS key off that attribute, the
 * `data-mode` / `data-surface` props, and the layout numbers returned here.
 * No component reads `matchMedia` for layout.
 *
 * Widths are integer CSS pixels. The boundaries are:
 *   phone   < 900
 *   tablet  900 - 1099
 *   compact 1100 - 1279
 *   desktop 1280 - 1439
 *   wide    >= 1440
 */
export type LayoutKind = 'phone' | 'tablet' | 'compact' | 'desktop' | 'wide'

export type HistoryMode = 'rail' | 'drawer'
export type NoteMode = 'column' | 'sheet'
/** How the breakdown is presented in the current layout. */
export type NoteSurface = 'column' | 'dialog' | 'sheet'

export interface PanelPreference {
  history: PanelState
  note: PanelState
}

export interface Layout {
  kind: LayoutKind
  history: HistoryMode
  note: NoteMode
  /** Width of the history rail when expanded. */
  historyWidth: number
  /** Width of the history rail when collapsed, or 0 on phone. */
  historyRailWidth: number
  /** Width of the breakdown column when open. Also the sheet width. */
  noteWidth: number
  /** Width of the collapsed breakdown rail, or 0 on phone. */
  noteRailWidth: number
  /** Whether the history rail may expand on this breakpoint. */
  canExpandHistory: boolean
  /** Whether the breakdown is a grid column rather than an overlay. */
  noteIsColumn: boolean
  /** Default open state when no stored preference exists. */
  historyOpenByDefault: boolean
  noteOpenByDefault: boolean
}

const PHONE = 900
const COMPACT = 1100
const DESKTOP = 1280
const WIDE = 1440

/** A width that is not a finite number falls back to the desktop layout. */
export function layoutFor(width: number): Layout {
  const w = Number.isFinite(width) ? width : DESKTOP

  if (w < PHONE) {
    return {
      kind: 'phone',
      history: 'drawer',
      note: 'sheet',
      historyWidth: 240,
      historyRailWidth: 0,
      noteWidth: 300,
      noteRailWidth: 0,
      canExpandHistory: false,
      noteIsColumn: false,
      historyOpenByDefault: false,
      noteOpenByDefault: false,
    }
  }

  if (w < COMPACT) {
    return {
      kind: 'tablet',
      history: 'rail',
      note: 'sheet',
      historyWidth: 240,
      historyRailWidth: 56,
      noteWidth: 300,
      noteRailWidth: 44,
      canExpandHistory: true,
      noteIsColumn: false,
      historyOpenByDefault: false,
      noteOpenByDefault: false,
    }
  }

  if (w < DESKTOP) {
    return {
      kind: 'compact',
      history: 'rail',
      note: 'column',
      historyWidth: 240,
      historyRailWidth: 56,
      noteWidth: 300,
      noteRailWidth: 44,
      canExpandHistory: true,
      noteIsColumn: true,
      historyOpenByDefault: false,
      noteOpenByDefault: true,
    }
  }

  if (w < WIDE) {
    return {
      kind: 'desktop',
      history: 'rail',
      note: 'column',
      historyWidth: 240,
      historyRailWidth: 56,
      noteWidth: 300,
      noteRailWidth: 44,
      canExpandHistory: true,
      noteIsColumn: true,
      historyOpenByDefault: true,
      noteOpenByDefault: true,
    }
  }

  return {
    kind: 'wide',
    history: 'rail',
    note: 'column',
    historyWidth: 240,
    historyRailWidth: 56,
    noteWidth: 320,
    noteRailWidth: 44,
    canExpandHistory: true,
    noteIsColumn: true,
    historyOpenByDefault: true,
    noteOpenByDefault: true,
  }
}

/**
 * Apply a stored panel preference without letting it break the current mode.
 *
 * A stored `open` never opens the history drawer or the breakdown sheet on
 * entry: those are overlays and must start closed. A stored value is still
 * honoured wherever the mode can represent it.
 */
export function resolveLayout(
  width: number,
  stored: PanelPreference | null,
): { layout: Layout; historyOpen: boolean; noteOpen: boolean } {
  const layout = layoutFor(width)

  const historyOpen =
    layout.history === 'rail'
      ? stored
        ? stored.history === 'open'
        : layout.historyOpenByDefault
      : false

  const noteOpen =
    layout.note === 'column'
      ? stored
        ? stored.note === 'open'
        : layout.noteOpenByDefault
      : false

  return { layout, historyOpen, noteOpen }
}

/** The grid width for the history column, given the current open state. */
export function historyColumnWidth(layout: Layout, open: boolean): number {
  if (layout.history === 'drawer') return 0
  return open ? layout.historyWidth : layout.historyRailWidth
}

/**
 * The grid width for the breakdown column, given the current open state.
 * A sheet is always a collapsed rail in the grid; it opens as an overlay.
 */
export function noteColumnWidth(layout: Layout, open: boolean): number {
  if (layout.note === 'sheet') return layout.noteRailWidth
  return open ? layout.noteWidth : layout.noteRailWidth
}
