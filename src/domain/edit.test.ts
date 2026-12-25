import { describe, expect, it } from 'vitest'
import {
  describeReps,
  duplicateWorkout,
  findOrCreateExercise,
  prescriptionForSlot,
  repsRange,
  moveItem,
  removeAt,
  replaceAt,
  resizeSeries,
  resizeWeeks,
  resizeWorkouts,
} from './edit'
import { createBlock, createCycle, createDeloadTemplate, createPrescription, createWorkout } from './factories'
import { blockWorkoutTotal } from './plan'
import type { Exercise } from './types'

describe('resizeWeeks', () => {
  const weeks = [
    createPrescription({ reps: [12, 10, 10] }),
    createPrescription({ reps: [10, 8, 8] }),
  ]

  it('acrescenta semanas copiando a última, sem compartilhar referências', () => {
    const result = resizeWeeks(weeks, 4)
    expect(result).toHaveLength(4)
    expect(result[3]).toEqual(weeks[1])
    expect(result[3]).not.toBe(weeks[1])
    expect(result[3].reps).not.toBe(weeks[1].reps)
    result[3].reps[0] = 99
    expect(weeks[1].reps[0]).toBe(10)
  })

  it('remove semanas do fim e nunca fica abaixo de 1', () => {
    expect(resizeWeeks(weeks, 1)).toEqual([weeks[0]])
    expect(resizeWeeks(weeks, 0)).toHaveLength(1)
  })

  it('cria uma prescrição padrão se a lista estava vazia', () => {
    expect(resizeWeeks([], 2)).toHaveLength(2)
  })
})

describe('resizeWorkouts', () => {
  it('acrescenta treinos "Treino N" e remove do fim, preservando os existentes', () => {
    const workouts = [createWorkout('Superiores', ['Costas'])]
    const grown = resizeWorkouts(workouts, 3)
    expect(grown.map((workout) => workout.name)).toEqual(['Superiores', 'Treino 2', 'Treino 3'])
    expect(grown[0]).toBe(workouts[0])
    expect(resizeWorkouts(grown, 2).map((workout) => workout.name)).toEqual(['Superiores', 'Treino 2'])
  })
})

describe('resizeSeries', () => {
  it('mantém reps e reps em reserva do mesmo tamanho', () => {
    const grown = resizeSeries(createPrescription({ reps: [12, 10], reserveReps: [2, 1] }), 4)
    expect(grown).toEqual({ reps: [12, 10, 10, 10], reserveReps: [2, 1, 1, 1], restSeconds: 90 })
    expect(resizeSeries(grown, 1)).toEqual({ reps: [12], reserveReps: [2], restSeconds: 90 })
  })
})

describe('listas', () => {
  it('replaceAt, removeAt e moveItem não alteram a original', () => {
    const items = ['a', 'b', 'c']
    expect(replaceAt(items, 1, 'x')).toEqual(['a', 'x', 'c'])
    expect(removeAt(items, 0)).toEqual(['b', 'c'])
    expect(moveItem(items, 0, 2)).toEqual(['b', 'c', 'a'])
    expect(moveItem(items, 2, 1)).toEqual(['a', 'c', 'b'])
    expect(items).toEqual(['a', 'b', 'c'])
  })

  it('moveItem ignora índices fora dos limites', () => {
    const items = ['a', 'b']
    expect(moveItem(items, 0, 5)).toBe(items)
    expect(moveItem(items, -1, 0)).toBe(items)
  })
})

describe('findOrCreateExercise', () => {
  const library: Exercise[] = []

  it('cria um exercício novo com padrões razoáveis', () => {
    const { exercises, exercise } = findOrCreateExercise(library, {
      name: '  Remada curvada ',
      muscleGroup: 'Costas',
    })
    expect(exercises).toHaveLength(1)
    expect(exercise).toMatchObject({
      name: 'Remada curvada',
      muscleGroup: 'Costas',
      equipment: '',
      weightUnit: 'kg',
      initialWeight: null,
      archived: false,
    })
    expect(library).toHaveLength(0)
  })

  it('reaproveita o existente ignorando maiúsculas e acentos', () => {
    const first = findOrCreateExercise([], { name: 'Tríceps na corda', muscleGroup: 'Tríceps' })
    const again = findOrCreateExercise(first.exercises, {
      name: 'triceps NA corda',
      muscleGroup: 'triceps',
    })
    expect(again.exercise.id).toBe(first.exercise.id)
    expect(again.exercises).toBe(first.exercises)
  })

  it('desarquiva um exercício arquivado em vez de duplicar', () => {
    const first = findOrCreateExercise([], { name: 'Barra fixa', muscleGroup: 'Costas' })
    const archived = first.exercises.map((exercise) => ({ ...exercise, archived: true }))
    const again = findOrCreateExercise(archived, { name: 'Barra fixa', muscleGroup: 'Costas' })
    expect(again.exercises).toHaveLength(1)
    expect(again.exercise.archived).toBe(false)
  })

  it('usa "Sem categoria" quando o grupo vem vazio', () => {
    const { exercise } = findOrCreateExercise([], { name: 'Prancha', muscleGroup: ' ' })
    expect(exercise.muscleGroup).toBe('Sem categoria')
  })
})

describe('blockWorkoutTotal', () => {
  it('soma semanas de trabalho × treinos + treinos do deload do ciclo', () => {
    const cycle = createCycle('MAX')
    cycle.deload = createDeloadTemplate(['A'])
    const block = createBlock('B', [createWorkout('1'), createWorkout('2'), createWorkout('3')])
    expect(blockWorkoutTotal(block, cycle)).toBe(3 * 3 + 2)
    expect(blockWorkoutTotal({ ...block, deload: false }, cycle)).toBe(9)
    expect(blockWorkoutTotal(block, { ...cycle, deload: null })).toBe(9)
  })
})

describe('faixas de reps e séries por vaga', () => {
  it('repsRange, formatRepsRange e describeReps', () => {
    const fixed = createPrescription({ reps: [10, 8], reserveReps: [2, 1] })
    expect(describeReps(fixed)).toBe('10 / 8')
    const range = { ...fixed, repsMax: [12, 10] }
    expect(repsRange(range, 1)).toEqual({ min: 8, max: 10 })
    expect(repsRange(range, 5)).toEqual({ min: 8, max: 10 }) // além da última: repete a última
    expect(describeReps(range)).toBe('10–12 / 8–10')
  })

  it('resizeSeries acompanha repsMax', () => {
    const range = { ...createPrescription({ reps: [10, 8], reserveReps: [2, 1] }), repsMax: [12, 10] }
    expect(resizeSeries(range, 3).repsMax).toEqual([12, 10, 10])
    expect(resizeSeries(range, 1).repsMax).toEqual([12])
  })

  it('prescriptionForSlot só muda quando há override', () => {
    const base = createPrescription({ reps: [10, 8], reserveReps: [2, 1] })
    expect(prescriptionForSlot(base, null)).toBe(base)
    expect(prescriptionForSlot(base, 2)).toBe(base)
    expect(prescriptionForSlot(base, 4).reps).toEqual([10, 8, 8, 8])
  })

  it('duplicateWorkout gera ids novos e mantém exercícios', () => {
    const workout = createWorkout('Superiores', ['Peitoral', 'Costas'])
    workout.slots[0].sets = 4
    const copy = duplicateWorkout(workout)
    expect(copy.id).not.toBe(workout.id)
    expect(copy.name).toBe('Superiores (cópia)')
    expect(copy.slots.map((slot) => slot.muscleGroup)).toEqual(['Peitoral', 'Costas'])
    expect(copy.slots[0].id).not.toBe(workout.slots[0].id)
    expect(copy.slots[0].sets).toBe(4)
  })
})
