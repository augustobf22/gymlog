import { describe, expect, it } from 'vitest'
import {
  createBlock,
  createCycle,
  createMesocycle,
  createPrescription,
  createWorkout,
} from './factories'
import { flattenPlan } from './plan'
import { createRun, startSession, updateLoggedSet } from './session'
import { syncOpenSessions } from './sync'
import type { AppData, Prescription } from './types'

const NOW = '2026-12-26T07:00:00Z'
const fixed = createPrescription({ reps: [12, 12, 12] })
const range: Prescription = { ...fixed, reps: [10, 10, 10], repsMax: [12, 12, 12] }

/** Treino iniciado com meta fixa; depois o plano passa a ter `next`. */
function scenario(next: Prescription): AppData {
  const block = { ...createBlock('B1', [createWorkout('Inferiores', ['Pernas'])]), weeks: [fixed] }
  const cycle = {
    ...createCycle('MAX'),
    mesocycles: [{ ...createMesocycle('M1'), blocks: [block] }],
  }
  const run = createRun(cycle.id, NOW)
  const session = startSession({
    run,
    step: flattenPlan(cycle)[0],
    exercises: [],
    sessions: [],
    now: NOW,
  })
  const edited = {
    ...cycle,
    mesocycles: [{ ...cycle.mesocycles[0], blocks: [{ ...block, weeks: [next] }] }],
  }
  return { version: 2, cycles: [edited], exercises: [], runs: [run], sessions: [session] }
}

describe('syncOpenSessions', () => {
  it('aplica a faixa de reps criada depois de o treino começar', () => {
    const [session] = syncOpenSessions(scenario(range)).sessions
    expect(session.prescription).toEqual(range)
    expect(session.exercises[0].sets.map((set) => set.reps)).toEqual([10, 10, 10])
  })

  it('preserva as séries já marcadas', () => {
    const data = scenario({ ...range, reps: [10], repsMax: [12], reserveReps: [1] })
    const slotId = data.sessions[0].exercises[0].slotId
    data.sessions[0] = updateLoggedSet(data.sessions[0], slotId, 1, { completed: true })
    const [session] = syncOpenSessions(data).sessions
    expect(session.exercises[0].sets.map((set) => [set.reps, set.completed])).toEqual([
      [10, false],
      [12, true],
    ])
  })

  it('não mexe em treino concluído nem quando o plano não mudou', () => {
    const same = scenario(fixed)
    expect(syncOpenSessions(same)).toBe(same)
    const done = scenario(range)
    done.sessions[0] = { ...done.sessions[0], status: 'completed', finishedAt: NOW }
    expect(syncOpenSessions(done)).toBe(done)
  })
})
