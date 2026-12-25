import { describe, expect, it } from 'vitest'
import { findOrCreateExercise } from './edit'
import {
  createBlock,
  createCycle,
  createDeloadTemplate,
  createMesocycle,
  createPrescription,
  createSlot,
  createWorkout,
} from './factories'
import { flattenPlan, getPlanProgress, type PlanStep } from './plan'
import {
  activeRun,
  addExtraExercise,
  addLoggedSet,
  createRun,
  describePerformance,
  estimateMinutes,
  finishSession,
  previousPerformance,
  rememberSlotChoices,
  removeLoggedExercise,
  removeLoggedSet,
  seedSets,
  sessionProgress,
  setWeightFrom,
  skipStep,
  startSession,
  stepForSession,
  swapExercise,
  unresolvedExercises,
  updateLoggedSet,
} from './session'
import type { Exercise, TrainingCycle, WorkoutSession } from './types'
import { isAppData } from './validate'

const T0 = '2026-03-01T10:00:00.000Z'
const T1 = '2026-03-02T10:00:00.000Z'
const T2 = '2026-03-03T10:00:00.000Z'

function library() {
  let exercises: Exercise[] = []
  const add = (name: string, group: string, initialWeight: number | null = null) => {
    const result = findOrCreateExercise(exercises, { name, muscleGroup: group })
    exercises = result.exercises.map((exercise) =>
      exercise.id === result.exercise.id ? { ...exercise, initialWeight } : exercise,
    )
    return exercises.find((exercise) => exercise.id === result.exercise.id) as Exercise
  }
  return { add, all: () => exercises }
}

function setup() {
  const lib = library()
  const supino = lib.add('Supino reto', 'Peitoral', 20)
  const remada = lib.add('Remada curvada', 'Costas')
  const crucifixo = lib.add('Crucifixo', 'Peitoral')

  const fixed = createSlot('Peitoral', supino.id) // fixo
  const free = createSlot('Costas') // livre, sem sugestão
  const upper = createWorkout('Superiores')
  upper.slots = [fixed, free]

  const cycle: TrainingCycle = createCycle('MAX')
  cycle.deload = createDeloadTemplate(['Costas'])
  const meso = createMesocycle('Hipertrofia')
  const block = createBlock('Bloco 1', [upper])
  block.deload = false
  block.weeks = [createPrescription({ reps: [12, 10, 10] }), createPrescription({ reps: [10, 8, 8] })]
  meso.blocks.push(block)
  cycle.mesocycles.push(meso)

  const steps = flattenPlan(cycle)
  const run = createRun(cycle.id, T0)
  return { cycle, steps, run, supino, remada, crucifixo, fixed, free, lib }
}

function completeAll(session: WorkoutSession, weight: number): WorkoutSession {
  return {
    ...session,
    exercises: session.exercises.map((logged) => ({
      ...logged,
      sets: logged.sets.map((set) => ({ ...set, weight, completed: true })),
    })),
  }
}

describe('runs', () => {
  it('activeRun devolve a execução aberta mais recente, filtrando por ciclo', () => {
    const a = { ...createRun('c1', T0), id: 'a' }
    const b = { ...createRun('c2', T0), id: 'b' }
    const closed = { ...createRun('c1', T0), id: 'z', finishedAt: T1 }
    expect(activeRun([a, b, closed])?.id).toBe('b')
    expect(activeRun([a, b, closed], 'c1')?.id).toBe('a')
    expect(activeRun([closed])).toBeNull()
  })
})

describe('startSession', () => {
  it('cria uma vaga por exercício, com reps da meta e carga inicial do exercício', () => {
    const { steps, run, lib, supino } = setup()
    const session = startSession({ run, step: steps[0], exercises: lib.all(), sessions: [], now: T0 })

    expect(session.status).toBe('in-progress')
    expect(session.workoutName).toBe('Superiores')
    expect(session.prescription).toEqual(steps[0].prescription)
    expect(session.exercises).toHaveLength(2)
    expect(session.exercises[0].exerciseId).toBe(supino.id)
    expect(session.exercises[0].sets).toEqual([
      { reps: 12, weight: 20, completed: false },
      { reps: 10, weight: 20, completed: false },
      { reps: 10, weight: 20, completed: false },
    ])
    expect(session.exercises[1].exerciseId).toBeNull()
  })

  it('a sessão é um dado válido para o armazenamento', () => {
    const { steps, run, lib, cycle } = setup()
    const session = startSession({ run, step: steps[0], exercises: lib.all(), sessions: [], now: T0 })
    expect(isAppData({ version: 2, cycles: [cycle], exercises: lib.all(), runs: [run], sessions: [session] })).toBe(true)
  })

  it('usa a carga da última vez de cada série do mesmo exercício', () => {
    const { steps, run, lib, supino } = setup()
    const first = startSession({ run, step: steps[0], exercises: lib.all(), sessions: [], now: T0 })
    const done = finishSession(
      updateLoggedSet(
        updateLoggedSet(
          updateLoggedSet(first, first.exercises[0].slotId, 0, { weight: 30, completed: true }),
          first.exercises[0].slotId, 1, { weight: 32.5, completed: true }),
        first.exercises[0].slotId, 2, { weight: 32.5, completed: true }),
      T1,
    )

    const second = startSession({ run, step: steps[1], exercises: lib.all(), sessions: [done], now: T2 })
    expect(second.exercises[0].exerciseId).toBe(supino.id)
    expect(second.exercises[0].sets.map((set) => set.weight)).toEqual([30, 32.5, 32.5])
  })
})

describe('previousPerformance', () => {
  it('ignora sessões em andamento e puladas e escolhe a mais recente', () => {
    const { steps, run, lib, supino } = setup()
    const base = startSession({ run, step: steps[0], exercises: lib.all(), sessions: [], now: T0 })
    const older = { ...finishSession(completeAll(base, 20), T0), id: 'older' }
    const newer = { ...finishSession(completeAll(base, 25), T2), id: 'newer' }
    const inProgress = { ...completeAll(base, 99), id: 'open' }
    const skipped = skipStep(run, steps[0], T2)

    const result = previousPerformance([older, newer, inProgress, skipped], supino.id)
    expect(result?.finishedAt).toBe(T2)
    expect(result?.sets.every((set) => set.weight === 25)).toBe(true)
  })

  it('devolve null se o exercício nunca foi feito', () => {
    expect(previousPerformance([], 'qualquer')).toBeNull()
  })
})

describe('seedSets e describePerformance', () => {
  it('séries extras repetem a carga da última série anterior', () => {
    const prescription = createPrescription({ reps: [10, 10, 10, 10] })
    const previous = {
      finishedAt: T0,
      sets: [
        { reps: 10, weight: 40, completed: true },
        { reps: 8, weight: 45, completed: true },
      ],
    }
    expect(seedSets(prescription, undefined, previous).map((set) => set.weight)).toEqual([40, 45, 45, 45])
    expect(seedSets(prescription, undefined, null).map((set) => set.weight)).toEqual([0, 0, 0, 0])
  })

  it('descreve a última vez de forma curta', () => {
    const same = { finishedAt: T0, sets: [12, 10, 8].map((reps) => ({ reps, weight: 20, completed: true })) }
    expect(describePerformance(same)).toBe('20 kg × 12, 10, 8')
    const mixed = {
      finishedAt: T0,
      sets: [
        { reps: 12, weight: 20, completed: true },
        { reps: 10, weight: 22.5, completed: true },
      ],
    }
    expect(describePerformance(mixed)).toBe('20 kg × 12 · 22.5 kg × 10')
  })
})

describe('edição da sessão', () => {
  it('trocar o exercício mantém séries marcadas e re-carrega as demais', () => {
    const { steps, run, lib, remada, supino } = setup()
    const history = finishSession(
      completeAll(startSession({ run, step: steps[0], exercises: lib.all(), sessions: [], now: T0 }), 60),
      T1,
    )
    const session = startSession({ run, step: steps[1], exercises: lib.all(), sessions: [], now: T2 })
    const slotId = session.exercises[0].slotId
    const marked = updateLoggedSet(session, slotId, 0, { weight: 22, completed: true })

    // `history` tem o supino a 20 kg (carga inicial) marcado como 60: simulamos um histórico de remada
    const remadaHistory: WorkoutSession = {
      ...history,
      id: 'h',
      exercises: [{ slotId: 'x', exerciseId: remada.id, sets: [{ reps: 10, weight: 50, completed: true }] }],
    }
    const swapped = swapExercise(marked, slotId, remada, [remadaHistory])

    expect(swapped.exercises[0].exerciseId).toBe(remada.id)
    expect(swapped.exercises[0].sets[0]).toEqual({ reps: 10, weight: 22, completed: true })
    expect(swapped.exercises[0].sets[1].weight).toBe(50)
    expect(marked.exercises[0].exerciseId).toBe(supino.id) // original intacto
  })

  it('adiciona séries, exercício extra e remove exercício', () => {
    const { steps, run, lib, crucifixo } = setup()
    let session = startSession({ run, step: steps[0], exercises: lib.all(), sessions: [], now: T0 })
    const slotId = session.exercises[0].slotId

    session = addLoggedSet(session, slotId)
    expect(session.exercises[0].sets).toHaveLength(4)
    expect(session.exercises[0].sets[3]).toEqual({ reps: 10, weight: 20, completed: false })

    session = addExtraExercise(session, crucifixo, [])
    expect(session.exercises).toHaveLength(3)
    expect(session.exercises[2].exerciseId).toBe(crucifixo.id)
    expect(session.exercises[2].slotId.startsWith('extra-')).toBe(true)

    session = removeLoggedExercise(session, session.exercises[2].slotId)
    expect(session.exercises).toHaveLength(2)
  })

  it('sessionProgress conta séries marcadas', () => {
    const { steps, run, lib } = setup()
    let session = startSession({ run, step: steps[0], exercises: lib.all(), sessions: [], now: T0 })
    session = updateLoggedSet(session, session.exercises[0].slotId, 0, { completed: true })
    expect(sessionProgress(session)).toEqual({ done: 1, total: 6 })
  })
})

describe('finishSession', () => {
  it('guarda só o que foi feito e fecha a sessão', () => {
    const { steps, run, lib } = setup()
    let session = startSession({ run, step: steps[0], exercises: lib.all(), sessions: [], now: T0 })
    session = updateLoggedSet(session, session.exercises[0].slotId, 0, { completed: true })
    session = updateLoggedSet(session, session.exercises[0].slotId, 1, { completed: true })

    const done = finishSession(session, T1)
    expect(done.status).toBe('completed')
    expect(done.finishedAt).toBe(T1)
    expect(done.exercises).toHaveLength(1) // a vaga livre sem série marcada some
    expect(done.exercises[0].sets).toHaveLength(2)
  })

  it('unresolvedExercises acusa série marcada sem exercício escolhido', () => {
    const { steps, run, lib } = setup()
    let session = startSession({ run, step: steps[0], exercises: lib.all(), sessions: [], now: T0 })
    expect(unresolvedExercises(session)).toHaveLength(0)
    session = updateLoggedSet(session, session.exercises[1].slotId, 0, { completed: true })
    expect(unresolvedExercises(session)).toHaveLength(1)
  })

  it('concluir treinos faz o plano avançar; pular também', () => {
    const { cycle, steps, run, lib } = setup()
    expect(steps).toHaveLength(2) // 2 semanas de trabalho × 1 treino, sem deload
    const first = finishSession(
      completeAll(startSession({ run, step: steps[0], exercises: lib.all(), sessions: [], now: T0 }), 20),
      T1,
    )
    let progress = getPlanProgress(cycle, [first], run.id)
    expect(progress.completedSteps).toBe(1)
    expect(progress.next?.key).toBe(steps[1].key)

    progress = getPlanProgress(cycle, [first, skipStep(run, steps[1], T2)], run.id)
    expect(progress.next).toBeNull()
  })
})

describe('rememberSlotChoices', () => {
  it('guarda a escolha só nas vagas livres', () => {
    const { cycle, steps, run, lib, remada, crucifixo, supino, fixed, free } = setup()
    let session = startSession({ run, step: steps[0], exercises: lib.all(), sessions: [], now: T0 })
    session = swapExercise(session, free.id, remada, [])
    session = swapExercise(session, fixed.id, crucifixo, []) // empréstimo em vaga fixa

    const updated = rememberSlotChoices(cycle, session)
    const slots = updated.mesocycles[0].blocks[0].workouts[0].slots
    expect(slots.find((slot) => slot.id === free.id)?.exerciseId).toBe(remada.id)
    expect(slots.find((slot) => slot.id === fixed.id)?.exerciseId).toBe(supino.id)
    // não modifica o ciclo original
    expect(cycle.mesocycles[0].blocks[0].workouts[0].slots.find((slot) => slot.id === free.id)?.exerciseId).toBeNull()
  })

  it('na semana de deload, guarda no template compartilhado', () => {
    const { cycle, remada, lib } = setup()
    const withDeloadBlock = {
      ...cycle,
      mesocycles: cycle.mesocycles.map((meso) => ({
        ...meso,
        blocks: meso.blocks.map((block) => ({ ...block, deload: true })),
      })),
    }
    const deloadStep = flattenPlan(withDeloadBlock).find((step) => step.isDeload) as PlanStep
    const run = createRun(cycle.id, T0)
    let session = startSession({ run, step: deloadStep, exercises: lib.all(), sessions: [], now: T0 })
    session = swapExercise(session, deloadStep.workout.slots[0].id, remada, [])

    const updated = rememberSlotChoices(withDeloadBlock, session)
    expect(updated.deload?.workouts[0].slots[0].exerciseId).toBe(remada.id)
    expect(withDeloadBlock.deload?.workouts[0].slots[0].exerciseId).toBeNull()
  })

  it('devolve o ciclo sem mudar se o treino não existe mais', () => {
    const { cycle, steps, run, lib } = setup()
    const session = startSession({ run, step: steps[0], exercises: lib.all(), sessions: [], now: T0 })
    const orphan = { ...session, position: { ...session.position, workoutId: 'sumiu' } }
    expect(rememberSlotChoices(cycle, orphan)).toBe(cycle)
  })
})

describe('helpers', () => {
  it('estimateMinutes arredonda de 5 em 5, com mínimo de 5', () => {
    expect(estimateMinutes(12, 90)).toBe(25)
    expect(estimateMinutes(1, 30)).toBe(5)
  })

  it('stepForSession encontra o treino do plano pela posição', () => {
    const { steps, run, lib } = setup()
    const session = startSession({ run, step: steps[1], exercises: lib.all(), sessions: [], now: T0 })
    expect(stepForSession(steps, session)?.key).toBe(steps[1].key)
    expect(stepForSession([], session)).toBeUndefined()
  })
})

describe('setWeightFrom', () => {
  it('propaga para as séries seguintes não marcadas, sem mexer nas anteriores', () => {
    const { steps, run, lib } = setup()
    let session = startSession({ run, step: steps[0], exercises: lib.all(), sessions: [], now: T0 })
    const slotId = session.exercises[0].slotId

    session = setWeightFrom(session, slotId, 0, 30)
    expect(session.exercises[0].sets.map((set) => set.weight)).toEqual([30, 30, 30])

    session = setWeightFrom(session, slotId, 1, 35)
    expect(session.exercises[0].sets.map((set) => set.weight)).toEqual([30, 35, 35])
  })

  it('não altera séries seguintes já marcadas', () => {
    const { steps, run, lib } = setup()
    let session = startSession({ run, step: steps[0], exercises: lib.all(), sessions: [], now: T0 })
    const slotId = session.exercises[0].slotId
    session = updateLoggedSet(session, slotId, 2, { completed: true })
    session = setWeightFrom(session, slotId, 0, 40)
    expect(session.exercises[0].sets.map((set) => set.weight)).toEqual([40, 40, 20])
  })
})

describe('séries por vaga, faixas de reps e remover série', () => {
  it('a vaga pode ter mais ou menos séries que o bloco', () => {
    const { cycle, run, lib, fixed, free } = setup()
    fixed.sets = 4
    free.sets = 2
    const steps = flattenPlan(cycle)
    const session = startSession({ run, step: steps[0], exercises: lib.all(), sessions: [], now: T0 })

    expect(session.exercises[0].sets.map((set) => set.reps)).toEqual([12, 10, 10, 10])
    expect(session.exercises[1].sets.map((set) => set.reps)).toEqual([12, 10])
    // a prescrição do bloco continua intacta
    expect(session.prescription.reps).toEqual([12, 10, 10])
  })

  it('faixa de reps: a série começa no limite inferior', () => {
    const { cycle, run, lib } = setup()
    cycle.mesocycles[0].blocks[0].weeks[0] = createPrescription({ reps: [10, 8, 8] })
    cycle.mesocycles[0].blocks[0].weeks[0].repsMax = [12, 10, 10]
    const steps = flattenPlan(cycle)
    const session = startSession({ run, step: steps[0], exercises: lib.all(), sessions: [], now: T0 })

    expect(session.exercises[0].sets.map((set) => set.reps)).toEqual([10, 8, 8])
  })

  it('removeLoggedSet tira a última série e mantém ao menos uma', () => {
    const { steps, run, lib, fixed } = setup()
    let session = startSession({ run, step: steps[0], exercises: lib.all(), sessions: [], now: T0 })
    session = removeLoggedSet(session, fixed.id)
    expect(session.exercises[0].sets).toHaveLength(2)
    session = removeLoggedSet(removeLoggedSet(session, fixed.id), fixed.id)
    expect(session.exercises[0].sets).toHaveLength(1)
  })
})
