import { describe, expect, it } from 'vitest'
import type { WorkoutSession } from '../domain'
import { dayKey, monthGrid, sessionsByDay } from './calendar'

const make = (id: string, status: WorkoutSession['status'], finishedAt: string | null) =>
  ({ id, status, finishedAt }) as WorkoutSession

describe('calendário', () => {
  it('dayKey usa o dia local', () => {
    expect(dayKey(new Date(2026, 2, 7, 23, 30))).toBe('2026-03-07')
  })

  it('agrupa só treinos concluídos, por dia e em ordem', () => {
    const late = new Date(2026, 2, 7, 20).toISOString()
    const early = new Date(2026, 2, 7, 8).toISOString()
    const other = new Date(2026, 2, 9, 8).toISOString()
    const days = sessionsByDay([
      make('late', 'completed', late),
      make('early', 'completed', early),
      make('other', 'completed', other),
      make('skip', 'skipped', other),
      make('open', 'in-progress', null),
    ])
    expect([...days.keys()]).toEqual(['2026-03-07', '2026-03-09'])
    expect(days.get('2026-03-07')?.map((s) => s.id)).toEqual(['early', 'late'])
    expect(days.get('2026-03-09')?.map((s) => s.id)).toEqual(['other'])
  })

  it('monthGrid começa no domingo e completa as semanas', () => {
    const weeks = monthGrid(2026, 2) // março de 2026 começa num domingo
    expect(weeks[0][0]).toBe(1)
    expect(weeks.every((week) => week.length === 7)).toBe(true)
    expect(weeks.flat().filter((day) => day !== null)).toHaveLength(31)
    const feb = monthGrid(2026, 1) // fevereiro de 2026 também começa no domingo, 28 dias
    expect(feb).toHaveLength(4)
  })
})
