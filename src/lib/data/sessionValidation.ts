import type { Session } from './types'
import { StoredSession } from './schema'

export {
  MAX_CHUNKS_PER_SESSION,
  MAX_CONSTRUCTION_STEPS,
  MAX_CREDIT_LENGTH,
  MAX_EXAMPLES_PER_CHUNK,
  MAX_FURIGANA_SEGMENTS,
  MAX_ID_LENGTH,
  MAX_LOOKUP_LENGTH,
  MAX_LONG_TEXT_LENGTH,
  MAX_NATURAL_PARTS,
  MAX_SENTENCE_NOTE_ENTRIES,
  MAX_SHORT_TEXT_LENGTH,
  MAX_TEXT_LENGTH,
  MAX_URL_LENGTH,
} from './schema'

/**
 * Tolerant check for sessions loaded from storage or imported from a backup.
 * The session reader assumes every required field is present and bounded, so a
 * corrupted record must be rejected before it reaches the UI.
 */
export function isSession(value: unknown): value is Session {
  return StoredSession.safeParse(value).success
}

/**
 * Backups use the same tolerant shape as stored sessions. Keeping the named
 * export makes the import boundary explicit.
 */
export function isBackupSession(value: unknown): value is Session {
  return isSession(value)
}
