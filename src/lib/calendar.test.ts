import { describe, expect, it } from 'vitest'
import type { WorkoutSession } from '../domain'
import { dayKey, monthGrid, sessionsByDay, weekStreak } from './calendar'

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

describe('weekStreak', () => {
  const at = (month: number, day: number) =>
    make(`s${month}-${day}`, 'completed', new Date(2026, month - 1, day, 12).toISOString())
  // 2026-03-18 é uma quarta-feira; a semana começa no domingo 15.
  const now = new Date(2026, 2, 18, 12).getTime()

  it('conta semanas seguidas que bateram a meta', () => {
    const sessions = [at(3, 2), at(3, 4), at(3, 9), at(3, 11), at(3, 16), at(3, 17)]
    expect(weekStreak(sessions, 2, now)).toEqual({ streak: 3, thisWeek: 2 })
  })

  it('semana atual incompleta não quebra a sequência', () => {
    const sessions = [at(3, 2), at(3, 4), at(3, 9), at(3, 11), at(3, 16)]
    expect(weekStreak(sessions, 2, now)).toEqual({ streak: 2, thisWeek: 1 })
  })

  it('uma semana abaixo da meta interrompe', () => {
    const sessions = [at(3, 2), at(3, 4), at(3, 9), at(3, 16), at(3, 17)]
    expect(weekStreak(sessions, 2, now).streak).toBe(1)
    expect(weekStreak([], 3, now)).toEqual({ streak: 0, thisWeek: 0 })
  })
})
