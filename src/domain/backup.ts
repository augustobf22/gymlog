import type { AppData } from './types'
import { isAppData } from './validate'

export const BACKUP_APP = 'gymlog'

/** Arquivo de backup: os dados dentro de um envelope que identifica o app e a data. */
export type BackupFile = {
  app: typeof BACKUP_APP
  version: 2
  exportedAt: string
  data: AppData
}

export function createBackup(data: AppData, now: string): string {
  const file: BackupFile = { app: BACKUP_APP, version: 2, exportedAt: now, data }
  return JSON.stringify(file, null, 2)
}

export type BackupSummary = {
  exportedAt: string | null
  cycles: number
  exercises: number
  completedSessions: number
}

export type BackupResult =
  | { ok: true; data: AppData; summary: BackupSummary }
  | { ok: false; message: string }

/** Lê um arquivo de backup (com envelope ou só os dados). Nada é aplicado antes de validar. */
export function parseBackup(text: string): BackupResult {
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    return { ok: false, message: 'Este arquivo não é um backup do GymLog (JSON inválido).' }
  }

  const envelope =
    typeof parsed === 'object' && parsed !== null && 'data' in parsed && 'app' in parsed
      ? (parsed as { app: unknown; exportedAt?: unknown; data: unknown })
      : null
  if (envelope && envelope.app !== BACKUP_APP) {
    return { ok: false, message: 'Este arquivo não é um backup do GymLog.' }
  }

  const candidate = envelope ? envelope.data : parsed
  if (!isAppData(candidate)) {
    return {
      ok: false,
      message: 'O backup está incompleto ou é de uma versão que este app não entende.',
    }
  }

  return {
    ok: true,
    data: candidate,
    summary: {
      exportedAt: envelope && typeof envelope.exportedAt === 'string' ? envelope.exportedAt : null,
      cycles: candidate.cycles.length,
      exercises: candidate.exercises.length,
      completedSessions: candidate.sessions.filter((session) => session.status === 'completed').length,
    },
  }
}
