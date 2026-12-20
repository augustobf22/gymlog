import { describe, expect, it } from 'vitest'
import { createBackup, parseBackup } from './backup'
import { emptyAppData } from './storage'
import type { AppData } from './types'

const data: AppData = {
  ...emptyAppData(),
  exercises: [
    { id: 'e1', name: 'Supino', muscleGroup: 'Peitoral', equipment: '', weightUnit: 'kg', initialWeight: null, archived: false },
  ],
}

describe('backup', () => {
  it('exporta e importa os mesmos dados', () => {
    const result = parseBackup(createBackup(data, '2026-03-01T10:00:00.000Z'))
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.data).toEqual(data)
      expect(result.summary).toEqual({
        exportedAt: '2026-03-01T10:00:00.000Z',
        cycles: 0,
        exercises: 1,
        completedSessions: 0,
      })
    }
  })

  it('aceita os dados puros (como estão no localStorage)', () => {
    expect(parseBackup(JSON.stringify(data)).ok).toBe(true)
  })

  it('recusa texto que não é JSON, outro app e dados inválidos', () => {
    expect(parseBackup('isto não é json')).toMatchObject({ ok: false })
    expect(parseBackup(JSON.stringify({ app: 'outro', data }))).toMatchObject({ ok: false })
    expect(parseBackup(JSON.stringify({ app: 'gymlog', data: { version: 2, cycles: 'x' } }))).toMatchObject({
      ok: false,
    })
    expect(parseBackup('{}')).toMatchObject({ ok: false })
  })
})
