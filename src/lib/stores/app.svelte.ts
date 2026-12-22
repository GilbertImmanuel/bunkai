import type { FuriganaSettings, Session, Theme, TranslationMode, View } from '../data/types'
import { sampleSession } from '../data/sample'
import { layoutFor, resolveLayout } from '../layout'
import {
  type LayoutPreference,
  readFurigana,
  readLayout,
  readTheme,
  readTranslationMode,
  writeFurigana,
  writeLastSessionId,
  writeLayout,
  writeTheme,
  writeTranslationMode,
} from '../utils/persistence'

export interface AppState {
  view: View
  theme: Theme
  currentSession: Session
  selectedChunk: number
  noteOpen: boolean
  historyOpen: boolean
  translationMode: TranslationMode
  furigana: FuriganaSettings
}

const initialWidth = typeof window === 'undefined' ? 1280 : window.innerWidth
const initialLayout = resolveLayout(initialWidth, readLayout())

export const appState = $state<AppState>({
  view: 'home',
  theme: readTheme() ?? 'light',
  currentSession: sampleSession,
  selectedChunk: 5,
  noteOpen: initialLayout.noteOpen,
  historyOpen: initialLayout.historyOpen,
  translationMode: readTranslationMode() ?? 'raw',
  furigana: readFurigana() ?? { name: true, word: true },
})

export function setView(view: View): void {
  appState.view = view
}

export function goHome(): void {
  appState.view = 'home'
}

export function openSession(session: Session, chunk?: number): void {
  appState.currentSession = session
  appState.selectedChunk = chunk ?? Math.max(1, session.chunks.length - 1)
  appState.view = 'workspace'
  appState.noteOpen = resolveLayout(
    typeof window === 'undefined' ? 1280 : window.innerWidth,
    readLayout(),
  ).noteOpen
  writeLastSessionId(session.id)
}

export function updateCurrentSession(session: Session): void {
  appState.currentSession = session
}

export function toggleTheme(): void {
  appState.theme = appState.theme === 'light' ? 'dark' : 'light'
  writeTheme(appState.theme)
}

function currentLayout() {
  return layoutFor(typeof window === 'undefined' ? 1280 : window.innerWidth)
}

function persistPanelState(): void {
  const layout = currentLayout()
  const stored = readLayout()
  const history =
    layout.history === 'rail' ? (appState.historyOpen ? 'open' : 'collapsed') : stored?.history
  const note =
    layout.note === 'column' ? (appState.noteOpen ? 'open' : 'collapsed') : (stored?.note ?? 'open')
  if (!history || !note) return
  writeLayout({ history, note })
}

export function toggleHistory(): void {
  appState.historyOpen = !appState.historyOpen
  if (currentLayout().history === 'rail') persistPanelState()
}

export function openNote(): void {
  appState.noteOpen = true
  if (currentLayout().note === 'column') persistPanelState()
}

export function closeNote(): void {
  appState.noteOpen = false
  if (currentLayout().note === 'column') persistPanelState()
}

export function toggleNote(): void {
  appState.noteOpen = !appState.noteOpen
  if (currentLayout().note === 'column') persistPanelState()
}

export function selectChunk(n: number): void {
  const count = appState.currentSession.chunks.length
  appState.selectedChunk = Math.max(1, Math.min(count, n))
}

export function chooseChunk(n: number, forceOpen = false): void {
  const count = appState.currentSession.chunks.length
  const next = Math.max(1, Math.min(count, n))

  if (next === appState.selectedChunk && !forceOpen) {
    appState.noteOpen = !appState.noteOpen
    if (currentLayout().note === 'column') persistPanelState()
    return
  }

  appState.selectedChunk = next
  appState.noteOpen = true
  if (currentLayout().note === 'column') persistPanelState()
}

export function setTranslationMode(mode: TranslationMode): void {
  appState.translationMode = mode
  writeTranslationMode(mode)
}

export function setFurigana(settings: FuriganaSettings): void {
  appState.furigana = settings
  writeFurigana(settings)
}

export function toggleFurigana(kind: 'name' | 'word'): void {
  setFurigana({
    ...appState.furigana,
    [kind]: !appState.furigana[kind],
  })
}

export function applyLayout(layout: LayoutPreference | null): void {
  const resolved = resolveLayout(typeof window === 'undefined' ? 1280 : window.innerWidth, layout)
  appState.historyOpen = resolved.historyOpen
  appState.noteOpen = resolved.noteOpen
}
