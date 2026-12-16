import { parseLegacyCycles, parseLegacySingleCycle, type LegacyCycle } from './legacy'
import { migrateLegacyCycles, type MigrationReport } from './migrate'
import type { AppData } from './types'
import { isAppData } from './validate'

export const STORAGE_KEYS = {
  /** Dados atuais (versão 2). */
  data: 'gymlog:data',
  /** Formato antigo: lista de ciclos. Nunca é alterado nem apagado, serve de backup. */
  legacyCycles: 'gymlog:cycles',
  /** Formato mais antigo ainda: um único ciclo. Também nunca é alterado. */
  legacyCycle: 'gymlog:cycle',
  /** Cópia do conteúdo de `data` quando ele está corrompido, para não se perder. */
  invalidBackup: 'gymlog:backup:invalid-data',
} as const

/** O mínimo que precisamos do `localStorage`, para poder testar com um objeto simples. */
export type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem'>

export type LoadResult = {
  data: AppData
  /** Mensagem para mostrar ao usuário (erro ou aviso), ou `null`. */
  message: string | null
  /** `true` se os dados vieram do formato antigo nesta chamada. */
  migrated: boolean
  report: MigrationReport | null
}

export type SaveResult = { ok: true } | { ok: false; message: string }

export function emptyAppData(): AppData {
  return { version: 2, cycles: [], exercises: [], runs: [], sessions: [] }
}

function describe(error: unknown): string {
  return error instanceof Error ? ` ${error.message}` : ''
}

function parseJson(raw: string): unknown {
  try {
    return JSON.parse(raw)
  } catch {
    return undefined
  }
}

/** Lê o formato antigo: a lista de ciclos tem prioridade sobre o ciclo único mais antigo. */
function readLegacy(storage: KeyValueStorage): LegacyCycle[] | 'none' | 'invalid' {
  const cyclesRaw = storage.getItem(STORAGE_KEYS.legacyCycles)
  if (cyclesRaw !== null) return parseLegacyCycles(cyclesRaw) ?? 'invalid'

  const singleRaw = storage.getItem(STORAGE_KEYS.legacyCycle)
  if (singleRaw === null) return 'none'

  const single = parseLegacySingleCycle(singleRaw)
  return single ? [single] : 'invalid'
}

export function saveAppData(storage: KeyValueStorage, data: AppData): SaveResult {
  try {
    storage.setItem(STORAGE_KEYS.data, JSON.stringify(data))
    return { ok: true }
  } catch (error) {
    return {
      ok: false,
      message: `Não foi possível salvar os dados neste dispositivo.${describe(error)}`,
    }
  }
}

/**
 * Carrega os dados do app.
 *
 * 1. Se existe `gymlog:data` válido, usa.
 * 2. Se existe `gymlog:data` inválido, guarda uma cópia em `invalidBackup`, devolve dados
 *    vazios e avisa (nada é sobrescrito até o app salvar de novo).
 * 3. Se não existe, procura o formato antigo, migra e grava o resultado em `gymlog:data`.
 *    As chaves antigas continuam intactas, então dá para voltar atrás.
 */
export function loadAppData(storage: KeyValueStorage): LoadResult {
  const empty = (message: string | null): LoadResult => ({
    data: emptyAppData(),
    message,
    migrated: false,
    report: null,
  })

  try {
    const stored = storage.getItem(STORAGE_KEYS.data)
    if (stored !== null) {
      const parsed = parseJson(stored)
      if (isAppData(parsed)) return { data: parsed, message: null, migrated: false, report: null }

      try {
        storage.setItem(STORAGE_KEYS.invalidBackup, stored)
      } catch {
        // Sem espaço para o backup: segue só com o aviso.
      }
      return empty(
        'Os dados salvos estão inválidos. Uma cópia foi guardada neste dispositivo; ' +
          'crie um novo ciclo para continuar.',
      )
    }

    const legacy = readLegacy(storage)
    if (legacy === 'none') return empty(null)
    if (legacy === 'invalid') {
      return empty('Os dados salvos dos ciclos estão inválidos. Crie um novo ciclo para continuar.')
    }

    const { data, report } = migrateLegacyCycles(legacy)
    const saved = saveAppData(storage, data)
    return {
      data,
      message: saved.ok ? null : saved.message,
      migrated: true,
      report,
    }
  } catch (error) {
    return empty(`Não foi possível carregar os dados salvos neste dispositivo.${describe(error)}`)
  }
}
