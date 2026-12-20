import { describe, expect, it, vi } from 'vitest'
import { newId } from './factories'
import { legacySampleCycle } from './fixtures'
import {
  STORAGE_KEYS,
  emptyAppData,
  loadAppData,
  saveAppData,
  type KeyValueStorage,
} from './storage'
import { isAppData } from './validate'

function memoryStorage(initial: Record<string, string> = {}) {
  const values = new Map(Object.entries(initial))
  const storage: KeyValueStorage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => {
      values.set(key, value)
    },
  }
  return { storage, values }
}

describe('loadAppData', () => {
  it('sem nada salvo, devolve dados vazios e nenhuma mensagem', () => {
    const { storage, values } = memoryStorage()
    const result = loadAppData(storage)
    expect(result).toEqual({ data: emptyAppData(), message: null, migrated: false, report: null })
    expect(values.size).toBe(0)
  })

  it('migra o formato antigo, grava o novo e não toca nas chaves antigas', () => {
    const legacyJson = JSON.stringify([legacySampleCycle()])
    const { storage, values } = memoryStorage({ [STORAGE_KEYS.legacyCycles]: legacyJson })

    const result = loadAppData(storage)

    expect(result.migrated).toBe(true)
    expect(result.message).toBeNull()
    expect(result.data.cycles).toHaveLength(1)
    expect(values.get(STORAGE_KEYS.legacyCycles)).toBe(legacyJson)
    expect(isAppData(JSON.parse(values.get(STORAGE_KEYS.data) ?? 'null'))).toBe(true)
  })

  it('na vez seguinte lê o formato novo e não migra de novo', () => {
    const { storage, values } = memoryStorage({
      [STORAGE_KEYS.legacyCycles]: JSON.stringify([legacySampleCycle()]),
    })
    const first = loadAppData(storage)
    // Mudar o formato antigo depois não deve ter efeito: o novo tem precedência.
    values.set(STORAGE_KEYS.legacyCycles, '[]')

    const second = loadAppData(storage)

    expect(second.migrated).toBe(false)
    expect(second.data).toEqual(first.data)
  })

  it('migra o ciclo único mais antigo (gymlog:cycle) com id "legacy-cycle"', () => {
    const { id: _id, ...single } = legacySampleCycle()
    void _id
    const { storage } = memoryStorage({ [STORAGE_KEYS.legacyCycle]: JSON.stringify(single) })

    const result = loadAppData(storage)

    expect(result.migrated).toBe(true)
    expect(result.data.cycles.map((cycle) => cycle.id)).toEqual(['legacy-cycle'])
  })

  it('a lista de ciclos tem prioridade sobre o ciclo único', () => {
    const { id: _id, ...single } = legacySampleCycle()
    void _id
    const { storage } = memoryStorage({
      [STORAGE_KEYS.legacyCycles]: JSON.stringify([legacySampleCycle()]),
      [STORAGE_KEYS.legacyCycle]: JSON.stringify(single),
    })
    expect(loadAppData(storage).data.cycles.map((cycle) => cycle.id)).toEqual(['cycle-max'])
  })

  it('formato antigo inválido: avisa, não grava nada e não apaga o original', () => {
    const { storage, values } = memoryStorage({ [STORAGE_KEYS.legacyCycles]: '{"quebrado":' })

    const result = loadAppData(storage)

    expect(result.data).toEqual(emptyAppData())
    expect(result.message).toContain('inválidos')
    expect(values.has(STORAGE_KEYS.data)).toBe(false)
    expect(values.get(STORAGE_KEYS.legacyCycles)).toBe('{"quebrado":')
  })

  it('dados novos corrompidos: guarda cópia, avisa e não sobrescreve', () => {
    const { storage, values } = memoryStorage({ [STORAGE_KEYS.data]: '{"version":2,"cycles":"x"}' })

    const result = loadAppData(storage)

    expect(result.data).toEqual(emptyAppData())
    expect(result.message).toContain('inválidos')
    expect(values.get(STORAGE_KEYS.invalidBackup)).toBe('{"version":2,"cycles":"x"}')
    expect(values.get(STORAGE_KEYS.data)).toBe('{"version":2,"cycles":"x"}')
  })

  it('erro ao ler o storage vira mensagem, sem lançar exceção', () => {
    const storage: KeyValueStorage = {
      getItem: () => {
        throw new Error('acesso negado')
      },
      setItem: () => {},
    }
    const result = loadAppData(storage)
    expect(result.data).toEqual(emptyAppData())
    expect(result.message).toContain('acesso negado')
  })

  it('se não conseguir gravar após migrar, devolve os dados migrados e o aviso', () => {
    const storage: KeyValueStorage = {
      getItem: (key) => (key === STORAGE_KEYS.legacyCycles ? JSON.stringify([legacySampleCycle()]) : null),
      setItem: () => {
        throw new Error('cota excedida')
      },
    }
    const result = loadAppData(storage)
    expect(result.migrated).toBe(true)
    expect(result.data.cycles).toHaveLength(1)
    expect(result.message).toContain('cota excedida')
  })
})

describe('saveAppData', () => {
  it('grava e relê os mesmos dados', () => {
    const { storage } = memoryStorage()
    const data = emptyAppData()
    data.runs.push({ id: newId('run'), cycleId: 'c', startedAt: '2026-01-01T00:00:00.000Z', finishedAt: null })

    expect(saveAppData(storage, data)).toEqual({ ok: true })
    expect(loadAppData(storage).data).toEqual(data)
  })

  it('devolve ok:false com mensagem quando o storage falha', () => {
    const setItem = vi.fn(() => {
      throw new Error('sem espaço')
    })
    const result = saveAppData({ getItem: () => null, setItem }, emptyAppData())
    expect(result).toEqual({
      ok: false,
      message: 'Não foi possível salvar os dados neste dispositivo. sem espaço',
    })
  })
})
