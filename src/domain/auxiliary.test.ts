import { describe, expect, it } from 'vitest'
import { resizeWeeks } from './edit'
import {
  createBlock,
  createCycle,
  createMesocycle,
  createPrescription,
  createWorkout,
} from './factories'
import { flattenPlan } from './plan'
import { createRun, startSession } from './session'
import { isPrescription } from './validate'

const NOW = '2026-12-26T12:00:00Z'
const auxiliary = createPrescription({ reps: [6, 6, 6], restSeconds: 120 })
const week = { ...createPrescription({ reps: [4, 4, 4], restSeconds: 240 }), auxiliary }

describe('exercícios auxiliares', () => {
  it('usam a meta auxiliar ao iniciar o treino', () => {
    const workout = createWorkout('Superiores', ['Ombros', 'Ombros'])
    workout.slots[1].auxiliary = true
    const block = { ...createBlock('B', [workout]), weeks: [week] }
    const cycle = {
      ...createCycle('MAX'),
      mesocycles: [{ ...createMesocycle('Força'), blocks: [block] }],
    }
    const session = startSession({
      run: createRun(cycle.id, NOW),
      step: flattenPlan(cycle)[0],
      exercises: [],
      sessions: [],
      now: NOW,
    })
    expect(session.exercises.map((item) => item.sets[0].reps)).toEqual([4, 6])
    expect(session.exercises.map((item) => item.auxiliary)).toEqual([undefined, true])
  })

  it('a meta auxiliar acompanha as semanas copiadas e é validada', () => {
    expect(resizeWeeks([week], 2)[1].auxiliary).toEqual(auxiliary)
    expect(isPrescription(week)).toBe(true)
    expect(isPrescription({ ...week, auxiliary: { reps: [] } })).toBe(false)
  })
})

describe('faixa de reps por treino', () => {
  it('substitui a da semana só no treino que a define', () => {
    const light = { ...createWorkout('Sexta', ['Costas']), repsTarget: { min: 25, max: 30 } }
    const block = { ...createBlock('B', [createWorkout('Segunda', ['Costas']), light]), weeks: [week] }
    const cycle = {
      ...createCycle('MAX'),
      mesocycles: [{ ...createMesocycle('M'), blocks: [block] }],
    }
    const [normal, high] = flattenPlan(cycle)
    expect(normal.prescription).toBe(week)
    expect(high.prescription.reps).toEqual([25, 25, 25])
    expect(high.prescription.repsMax).toEqual([30, 30, 30])
    expect(high.prescription.reserveReps).toEqual(week.reserveReps)
  })
})
