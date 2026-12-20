import { describe, expect, it } from 'vitest'
import { exerciseHistory, exerciseSummaries } from './history'
import type { WorkoutSession } from './types'

const session = (
  id: string,
  finishedAt: string | null,
  status: WorkoutSession['status'],
  exerciseId: string | null,
  sets: [number, number, boolean][],
) =>
  ({
    id,
    status,
    finishedAt,
    workoutName: 'Superiores',
    exercises: [
      { slotId: 's', exerciseId, sets: sets.map(([weight, reps, completed]) => ({ weight, reps, completed })) },
    ],
  }) as WorkoutSession

describe('exerciseHistory', () => {
  it('ordena por data, ignora séries não marcadas e sessões abertas ou puladas', () => {
    const history = exerciseHistory(
      [
        session('b', '2026-03-10T10:00:00Z', 'completed', 'e1', [[30, 10, true], [32, 8, true], [99, 5, false]]),
        session('a', '2026-03-03T10:00:00Z', 'completed', 'e1', [[20, 12, true]]),
        session('open', null, 'in-progress', 'e1', [[50, 5, true]]),
        session('skip', '2026-03-12T10:00:00Z', 'skipped', 'e1', [[60, 5, true]]),
        session('other', '2026-03-05T10:00:00Z', 'completed', 'e2', [[10, 10, true]]),
      ],
      'e1',
    )
    expect(history.map((entry) => entry.sessionId)).toEqual(['a', 'b'])
    expect(history[1].topWeight).toBe(32)
    expect(history[1].volume).toBe(30 * 10 + 32 * 8)
    expect(history[1].sets).toHaveLength(2)
  })
})

describe('exerciseSummaries', () => {
  it('lista exercícios feitos, do mais recente ao mais antigo', () => {
    const summaries = exerciseSummaries([
      session('1', '2026-03-03T10:00:00Z', 'completed', 'e1', [[20, 12, true]]),
      session('2', '2026-03-05T10:00:00Z', 'completed', 'e2', [[10, 10, true]]),
      session('3', '2026-03-07T10:00:00Z', 'completed', 'e1', [[25, 10, true]]),
      session('4', '2026-03-08T10:00:00Z', 'completed', null, [[25, 10, true]]),
    ])
    expect(summaries.map((item) => item.exerciseId)).toEqual(['e1', 'e2'])
    expect(summaries[0]).toMatchObject({ entries: 2, topWeight: 25 })
  })
})
