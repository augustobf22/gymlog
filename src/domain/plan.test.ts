import { describe, expect, it } from 'vitest'
import {
  createBlock,
  createCycle,
  createDeloadTemplate,
  createMesocycle,
  createPrescription,
  createWorkout,
  newId,
  normalizeLength,
} from './factories'
import {
  blockWeekCount,
  cycleWeekCount,
  findOpenSession,
  flattenPlan,
  getPlanProgress,
  mesocycleWeekCount,
  planIssues,
  positionKey,
} from './plan'
import type { TrainingCycle, WorkoutSession } from './types'
import { isAppData } from './validate'

/** Ciclo de teste: 2 mesociclos. O 1º tem 1 bloco (2 treinos, 3 semanas + deload); o 2º, 1 bloco sem deload. */
function buildCycle(): TrainingCycle {
  const cycle = createCycle('MAX')
  cycle.deload = createDeloadTemplate(['Peitoral', 'Costas'])

  const first = createMesocycle('Força')
  first.blocks.push(
    createBlock('Bloco 1', [
      createWorkout('Superiores A', ['Costas', 'Peitoral']),
      createWorkout('Inferiores A', ['Quadríceps']),
    ]),
  )
  const second = createMesocycle('Hipertrofia')
  const block = createBlock('Bloco 1', [createWorkout('Full', ['Costas'])])
  block.weeks = [createPrescription(), createPrescription()]
  block.deload = false
  second.blocks.push(block)

  cycle.mesocycles.push(first, second)
  return cycle
}

function session(
  cycle: TrainingCycle,
  stepIndex: number,
  status: WorkoutSession['status'],
  runId = 'run-1',
): WorkoutSession {
  const step = flattenPlan(cycle)[stepIndex]
  return {
    id: newId('session'),
    runId,
    cycleId: cycle.id,
    position: step.position,
    workoutName: step.workout.name,
    prescription: step.prescription,
    status,
    startedAt: '2026-01-01T10:00:00.000Z',
    finishedAt: status === 'in-progress' ? null : '2026-01-01T11:00:00.000Z',
    exercises: [],
  }
}

describe('contagem de semanas', () => {
  const cycle = buildCycle()

  it('soma semanas de trabalho e deload', () => {
    const [first, second] = cycle.mesocycles
    expect(blockWeekCount(first.blocks[0])).toBe(4)
    expect(mesocycleWeekCount(first)).toBe(4)
    expect(mesocycleWeekCount(second)).toBe(2)
    expect(cycleWeekCount(cycle)).toBe(6)
  })
})

describe('flattenPlan', () => {
  const cycle = buildCycle()
  const steps = flattenPlan(cycle)

  it('gera os treinos na ordem: semanas de trabalho, deload, próximo mesociclo', () => {
    // Mesociclo 1: 3 semanas × 2 treinos + deload com 2 treinos. Mesociclo 2: 2 semanas × 1 treino.
    expect(steps).toHaveLength(3 * 2 + 2 + 2 * 1)
    expect(steps.map((step) => step.workout.name)).toEqual([
      'Superiores A', 'Inferiores A',
      'Superiores A', 'Inferiores A',
      'Superiores A', 'Inferiores A',
      'Full body A', 'Full body B',
      'Full', 'Full',
    ])
  })

  it('numera as semanas no ciclo e dentro do bloco', () => {
    expect(steps.map((step) => step.weekNumber)).toEqual([1, 1, 2, 2, 3, 3, 4, 4, 5, 6])
    expect(steps.map((step) => step.weekInBlock)).toEqual([1, 1, 2, 2, 3, 3, 4, 4, 1, 2])
  })

  it('usa a prescrição do template de deload nas semanas de deload', () => {
    const deloadSteps = steps.filter((step) => step.isDeload)
    expect(deloadSteps).toHaveLength(2)
    for (const step of deloadSteps) {
      expect(step.prescription).toBe(cycle.deload?.prescription)
      expect(step.position.week).toEqual({ kind: 'deload' })
    }
  })

  it('cada treino do plano tem uma chave única, mesmo com deload compartilhado', () => {
    const second = createMesocycle('Outro')
    second.blocks.push(createBlock('B', [createWorkout('X')]))
    const twoBlocks = { ...cycle, mesocycles: [...cycle.mesocycles, second] }
    const keys = flattenPlan(twoBlocks).map((step) => step.key)
    expect(new Set(keys).size).toBe(keys.length)
  })

  it('a semana de deload existe mesmo sem template de deload, e o problema é apontado', () => {
    const broken = { ...buildCycle(), deload: null }
    expect(cycleWeekCount(broken)).toBe(6)
    expect(flattenPlan(broken)).toHaveLength(3 * 2 + 2 * 1)
    expect(planIssues(broken)).toEqual([
      'Bloco "Bloco 1" (Força) usa deload, mas o ciclo não tem template de deload.',
    ])
  })
})

describe('getPlanProgress', () => {
  const cycle = buildCycle()

  it('sem sessões, o próximo treino é o primeiro e nada está concluído', () => {
    const progress = getPlanProgress(cycle, [], 'run-1')
    expect(progress.completedSteps).toBe(0)
    expect(progress.next?.workout.name).toBe('Superiores A')
    expect(progress.next?.weekNumber).toBe(1)
    expect(progress.mesocycles.map((meso) => meso.fraction)).toEqual([0, 0])
  })

  it('conta treinos concluídos e pulados, e avança o próximo treino', () => {
    const sessions = [session(cycle, 0, 'completed'), session(cycle, 1, 'skipped')]
    const progress = getPlanProgress(cycle, sessions, 'run-1')
    expect(progress.completedSteps).toBe(2)
    expect(progress.next?.weekNumber).toBe(2)
    expect(progress.next?.workout.name).toBe('Superiores A')
  })

  it('treino em andamento não conta como concluído', () => {
    const sessions = [session(cycle, 0, 'in-progress')]
    const progress = getPlanProgress(cycle, sessions, 'run-1')
    expect(progress.completedSteps).toBe(0)
    const { position } = flattenPlan(cycle)[0]
    expect(findOpenSession(sessions, 'run-1', position)?.workoutName).toBe('Superiores A')
    expect(findOpenSession(sessions, 'run-2', position)).toBeNull()
  })

  it('não retoma no lugar da semana 2 um treino aberto na semana 1', () => {
    const [week1, , week2] = flattenPlan(cycle)
    expect(week2.position.workoutId).toBe(week1.position.workoutId)
    const sessions = [session(cycle, 0, 'in-progress')]
    expect(findOpenSession(sessions, 'run-1', week2.position)).toBeNull()
  })

  it('ignora sessões de outra execução do mesmo ciclo', () => {
    const sessions = [session(cycle, 0, 'completed', 'run-OLD')]
    expect(getPlanProgress(cycle, sessions, 'run-1').completedSteps).toBe(0)
  })

  it('calcula a fração por mesociclo para a barra de progresso', () => {
    const sessions = [0, 1, 2, 3].map((index) => session(cycle, index, 'completed'))
    const { mesocycles } = getPlanProgress(cycle, sessions, 'run-1')
    expect(mesocycles[0]).toMatchObject({ weeks: 4, totalSteps: 8, completedSteps: 4, fraction: 0.5 })
    expect(mesocycles[1]).toMatchObject({ weeks: 2, totalSteps: 2, completedSteps: 0, fraction: 0 })
  })

  it('devolve next = null quando o plano termina', () => {
    const all = flattenPlan(cycle).map((_, index) => session(cycle, index, 'completed'))
    const progress = getPlanProgress(cycle, all, 'run-1')
    expect(progress.next).toBeNull()
    expect(progress.completedSteps).toBe(progress.totalSteps)
  })

  it('positionKey é estável', () => {
    const [step] = flattenPlan(cycle)
    expect(positionKey(step.position)).toBe(step.key)
  })
})

describe('planIssues', () => {
  it('aponta mesociclo sem blocos, bloco sem treinos e bloco sem semanas', () => {
    const cycle = createCycle('X')
    cycle.mesocycles.push(createMesocycle('Vazio'))
    const withBlock = createMesocycle('Com bloco')
    const block = createBlock('B1', [])
    block.weeks = []
    block.deload = false
    withBlock.blocks.push(block)
    cycle.mesocycles.push(withBlock)

    expect(planIssues(cycle)).toEqual([
      'O mesociclo "Vazio" não tem blocos.',
      'Bloco "B1" (Com bloco) não tem treinos.',
      'Bloco "B1" (Com bloco) não tem semanas de trabalho.',
    ])
  })
})

describe('factories', () => {
  it('newId gera ids diferentes com o prefixo pedido', () => {
    const ids = Array.from({ length: 200 }, () => newId('slot'))
    expect(new Set(ids).size).toBe(200)
    expect(ids.every((id) => id.startsWith('slot-'))).toBe(true)
  })

  it('createPrescription mantém reps e reps em reserva com o mesmo tamanho', () => {
    expect(createPrescription({ reps: [8, 8, 8, 8], reserveReps: [1] })).toEqual({
      reps: [8, 8, 8, 8],
      reserveReps: [1, 1, 1, 1],
      restSeconds: 90,
    })
  })

  it('normalizeLength corta ou completa repetindo o último valor', () => {
    expect(normalizeLength([1, 2, 3], 2)).toEqual([1, 2])
    expect(normalizeLength([1, 2], 4)).toEqual([1, 2, 2, 2])
    expect(normalizeLength([], 2)).toEqual([0, 0])
  })

  it('o deload padrão tem 2 treinos full body com uma vaga por grupo', () => {
    const deload = createDeloadTemplate(['A', 'B', 'C'])
    expect(deload.workouts.map((workout) => workout.slots.length)).toEqual([3, 3])
    expect(deload.workouts.map((workout) => workout.name)).toEqual(['Full body A', 'Full body B'])
  })

  it('um ciclo criado pelas factories é um AppData válido', () => {
    const data = { version: 2 as const, cycles: [buildCycle()], exercises: [], runs: [], sessions: [] }
    expect(isAppData(data)).toBe(true)
  })

  it('isAppData rejeita reps e reps em reserva com tamanhos diferentes', () => {
    const cycle = buildCycle()
    cycle.mesocycles[0].blocks[0].weeks[0].reserveReps = [1]
    const data = { version: 2 as const, cycles: [cycle], exercises: [], runs: [], sessions: [] }
    expect(isAppData(data)).toBe(false)
  })
})
