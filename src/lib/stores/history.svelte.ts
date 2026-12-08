/* eslint-disable svelte/prefer-svelte-reactivity -- dates here are local clock values, not reactive state */
import type { Session } from '../data/types'
import { sampleSessions } from '../data/sessions'
import { mergeSessions, replaceSessions } from '../data/backup'
import { isSession } from '../data/sessionValidation'
import { applyLayout, openSession } from './app.svelte'
import {
  clearLastSessionId,
  readLastSessionId,
  readLayout,
  readSessions,
  writeLastSessionId,
  writeSessionQuarantine,
  writeSessions,
} from '../utils/persistence'

export interface HistoryState {
  sessions: Session[]
  loaded: boolean
  storageWarning: string | null
  rejectedCount: number
}

export interface SaveSessionResult {
  persisted: boolean
  added: boolean
}

export const historyState = $state<HistoryState>({
  sessions: [],
  loaded: false,
  storageWarning: null,
  rejectedCount: 0,
})

let initialized = false
let undoSessionId: string | null = null
let previousLastSessionId: string | null = null

function sortSessions(sessions: Session[]): Session[] {
  return [...sessions].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
}

const seedById = new Map(sampleSessions.map((session) => [session.id, session]))

function withSeedEnhancements(session: Session): Session {
  const seed = seedById.get(session.id)
  if (!seed) return session

  const naturalParts = session.naturalParts?.length ? session.naturalParts : seed.naturalParts
  const furiganaByChunk = new Map(seed.chunks.map((chunk) => [chunk.n, chunk.furigana]))

  let changed = false
  const chunks = session.chunks.map((chunk) => {
    if (chunk.furigana?.length) return chunk

    const furigana = furiganaByChunk.get(chunk.n)
    if (!furigana?.length) return chunk

    changed = true
    return { ...chunk, furigana }
  })

  if (!changed && naturalParts === session.naturalParts) return session

  return {
    ...session,
    ...(naturalParts ? { naturalParts } : {}),
    chunks,
  }
}

function snapshotSessions(sessions: Session[]): Session[] {
  return $state.snapshot(sessions) as Session[]
}

export function createSeedSessions(now: Date = new Date()): Session[] {
  const [sample, sessionA, sessionB] = sampleSessions
  const twoHoursAgo = new Date(now.getTime() - 2 * 3_600_000)
  const yesterday = new Date(now)
  yesterday.setDate(yesterday.getDate() - 1)

  return [
    { ...sample, createdAt: now.toISOString() },
    { ...sessionA, createdAt: twoHoursAgo.toISOString() },
    { ...sessionB, createdAt: yesterday.toISOString() },
  ]
}

function restoreLastSession(): void {
  const lastSessionId = readLastSessionId()
  if (!lastSessionId) return

  const session = historyState.sessions.find((item) => item.id === lastSessionId)
  if (!session) return

  const layout = readLayout()
  openSession(session)
  applyLayout(layout)
}

export async function initializeHistory(): Promise<void> {
  if (initialized) return
  initialized = true

  try {
    const stored = await readSessions()
    let warning: string | null = null
    let rejectedCount = 0

    if (stored === undefined) {
      const seeded = createSeedSessions()
      historyState.sessions = seeded
      await writeSessions(seeded)
    } else if (Array.isArray(stored)) {
      const valid: Session[] = []
      const rejected: unknown[] = []

      for (const item of stored) {
        if (isSession(item)) valid.push(withSeedEnhancements(item))
        else rejected.push(item)
      }

      historyState.sessions = sortSessions(valid)
      rejectedCount = rejected.length

      if (rejected.length > 0) {
        writeSessionQuarantine(rejected)
        warning = `${rejected.length} saved ${
          rejected.length === 1 ? 'session' : 'sessions'
        } could not be read.`
      }
    } else {
      const seeded = createSeedSessions()
      historyState.sessions = seeded
      await writeSessions(seeded)
    }

    historyState.rejectedCount = rejectedCount
    historyState.storageWarning = warning
  } catch {
    historyState.sessions = createSeedSessions()
    historyState.rejectedCount = 0
    historyState.storageWarning =
      'History is available for this tab only. IndexedDB could not be opened.'
  } finally {
    historyState.loaded = true
  }

  restoreLastSession()
}

export async function saveSession(session: Session): Promise<SaveSessionResult> {
  if (historyState.sessions.some((item) => item.id === session.id)) {
    return { persisted: true, added: false }
  }

  const saved: Session = {
    ...($state.snapshot(session) as Session),
    createdAt: new Date().toISOString(),
  }
  const currentLastSessionId = readLastSessionId()
  previousLastSessionId = currentLastSessionId === saved.id ? null : currentLastSessionId
  undoSessionId = saved.id

  historyState.sessions = sortSessions([saved, ...historyState.sessions])
  writeLastSessionId(saved.id)

  let persisted = true
  try {
    await writeSessions(snapshotSessions(historyState.sessions))
    historyState.storageWarning = null
  } catch {
    persisted = false
    historyState.storageWarning =
      'History is available for this tab only. IndexedDB could not be written.'
  }

  return { persisted, added: true }
}

export async function updateSession(session: Session): Promise<boolean> {
  if (!historyState.sessions.some((item) => item.id === session.id)) return false

  historyState.sessions = historyState.sessions.map((item) =>
    item.id === session.id ? ($state.snapshot(session) as Session) : item,
  )

  try {
    await writeSessions(snapshotSessions(historyState.sessions))
    historyState.storageWarning = null
    return true
  } catch {
    historyState.storageWarning =
      'History is available for this tab only. IndexedDB could not be written.'
    return false
  }
}

export type ImportMode = 'merge' | 'replace'

export interface ImportSessionsResult {
  imported: number
  skipped: number
  persisted: boolean
  mode: ImportMode
}

export async function importSessions(
  sessions: Session[],
  mode: ImportMode,
): Promise<ImportSessionsResult> {
  const clean = sessions.filter(isSession)
  let next: Session[]
  let imported: number
  let skipped: number

  // A pending Undo from an earlier save must not remove an imported session
  // that happens to reuse the saved id.
  undoSessionId = null
  previousLastSessionId = null

  if (mode === 'replace') {
    const result = replaceSessions(clean)
    next = result.sessions
    imported = result.imported
    skipped = result.skipped
    clearLastSessionId()
  } else {
    const result = mergeSessions(historyState.sessions, clean)
    next = result.sessions
    imported = result.added
    skipped = result.skipped
  }

  historyState.sessions = sortSessions(next)

  let persisted = true
  try {
    await writeSessions(snapshotSessions(historyState.sessions))
    historyState.storageWarning = null
  } catch {
    persisted = false
    historyState.storageWarning =
      'History is available for this tab only. IndexedDB could not be written.'
  }

  return { imported, skipped, persisted, mode }
}

export async function undoLastSave(): Promise<void> {
  if (!undoSessionId) return

  const removedId = undoSessionId
  undoSessionId = null

  historyState.sessions = historyState.sessions.filter((session) => session.id !== removedId)

  if (previousLastSessionId) {
    writeLastSessionId(previousLastSessionId)
  } else {
    clearLastSessionId()
  }
  previousLastSessionId = null

  try {
    await writeSessions(snapshotSessions(historyState.sessions))
  } catch {
    historyState.storageWarning =
      'History is available for this tab only. IndexedDB could not be written.'
  }
}

export interface DeleteSessionResult {
  deleted: boolean
  persisted: boolean
}

let deletedSession: Session | null = null
let deletedSessionWasLast = false

export async function deleteSession(sessionId: string): Promise<DeleteSessionResult> {
  const session = historyState.sessions.find((item) => item.id === sessionId)
  if (!session) return { deleted: false, persisted: true }

  deletedSession = $state.snapshot(session) as Session
  deletedSessionWasLast = readLastSessionId() === sessionId
  undoSessionId = null
  previousLastSessionId = null

  historyState.sessions = historyState.sessions.filter((item) => item.id !== sessionId)

  if (deletedSessionWasLast) clearLastSessionId()

  let persisted = true
  try {
    await writeSessions(snapshotSessions(historyState.sessions))
    historyState.storageWarning = null
  } catch {
    persisted = false
    historyState.storageWarning =
      'History is available for this tab only. IndexedDB could not be written.'
  }

  return { deleted: true, persisted }
}

export async function undoDeletedSession(): Promise<boolean> {
  const session = deletedSession
  if (!session) return false

  deletedSession = null
  if (!historyState.sessions.some((item) => item.id === session.id)) {
    historyState.sessions = sortSessions([session, ...historyState.sessions])
  }

  if (deletedSessionWasLast) {
    writeLastSessionId(session.id)
    deletedSessionWasLast = false
  }

  let persisted = true
  try {
    await writeSessions(snapshotSessions(historyState.sessions))
    historyState.storageWarning = null
  } catch {
    persisted = false
    historyState.storageWarning =
      'History is available for this tab only. IndexedDB could not be written.'
  }

  return persisted
}
