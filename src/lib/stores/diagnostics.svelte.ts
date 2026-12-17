import { appendDiagnosticRecord, type DiagnosticRecord } from '../ai/diagnostics'

export const diagnosticsState = $state<{ records: DiagnosticRecord[] }>({ records: [] })

export function recordDiagnostic(record: DiagnosticRecord): void {
  diagnosticsState.records = appendDiagnosticRecord(diagnosticsState.records, record)
}

export function latestDiagnostic(): DiagnosticRecord | undefined {
  return diagnosticsState.records[0]
}
