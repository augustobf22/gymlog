import { prescriptionForWorkout } from './edit'
import type {
  Block,
  Id,
  Mesocycle,
  PlanPosition,
  Prescription,
  TrainingCycle,
  Workout,
  WorkoutSession,
} from './types'

/* ---------- Contagem de semanas ---------- */

export function blockWeekCount(block: Block): number {
  return block.weeks.length + (block.deload ? 1 : 0)
}

export function mesocycleWeekCount(mesocycle: Mesocycle): number {
  return mesocycle.blocks.reduce((total, block) => total + blockWeekCount(block), 0)
}

export function cycleWeekCount(cycle: TrainingCycle): number {
  return cycle.mesocycles.reduce((total, mesocycle) => total + mesocycleWeekCount(mesocycle), 0)
}

/** Treinos de um bloco no ciclo todo: semanas de trabalho + o deload (se o ciclo tiver template). */
export function blockWorkoutTotal(block: Block, cycle: TrainingCycle): number {
  const work = block.weeks.length * block.workouts.length
  const deload = block.deload && cycle.deload ? cycle.deload.workouts.length : 0
  return work + deload
}

/* ---------- Plano linearizado ---------- */

/** Um treino do plano em ordem de execução, já com a prescrição da semana resolvida. */
export type PlanStep = {
  key: string
  position: PlanPosition
  mesocycle: Mesocycle
  block: Block
  workout: Workout
  prescription: Prescription
  /** Número da semana no ciclo inteiro (1-based). */
  weekNumber: number
  /** Número da semana dentro do bloco (1-based). O deload é a última. */
  weekInBlock: number
  isDeload: boolean
}

export function positionKey(position: PlanPosition): string {
  const week = position.week.kind === 'deload' ? 'deload' : `w${position.week.index}`
  return `${position.mesocycleId}/${position.blockId}/${week}/${position.workoutId}`
}

/**
 * Transforma o ciclo na lista ordenada de treinos a executar.
 * Se um bloco usa deload mas o ciclo não tem template de deload, a semana existe
 * (conta em `cycleWeekCount`) mas não gera treinos; `planIssues` aponta o problema.
 */
export function flattenPlan(cycle: TrainingCycle): PlanStep[] {
  const steps: PlanStep[] = []
  let weekNumber = 0

  for (const mesocycle of cycle.mesocycles) {
    for (const block of mesocycle.blocks) {
      block.weeks.forEach((prescription, index) => {
        weekNumber += 1
        for (const workout of block.workouts) {
          const position: PlanPosition = {
            mesocycleId: mesocycle.id,
            blockId: block.id,
            week: { kind: 'work', index },
            workoutId: workout.id,
          }
          steps.push({
            key: positionKey(position),
            position,
            mesocycle,
            block,
            workout,
            prescription: prescriptionForWorkout(prescription, workout),
            weekNumber,
            weekInBlock: index + 1,
            isDeload: false,
          })
        }
      })

      if (block.deload) {
        weekNumber += 1
        if (cycle.deload) {
          for (const workout of cycle.deload.workouts) {
            const position: PlanPosition = {
              mesocycleId: mesocycle.id,
              blockId: block.id,
              week: { kind: 'deload' },
              workoutId: workout.id,
            }
            steps.push({
              key: positionKey(position),
              position,
              mesocycle,
              block,
              workout,
              prescription: prescriptionForWorkout(cycle.deload.prescription, workout),
              weekNumber,
              weekInBlock: block.weeks.length + 1,
              isDeload: true,
            })
          }
        }
      }
    }
  }

  return steps
}

/* ---------- Progresso e próximo treino ---------- */

export type MesocycleProgress = {
  mesocycleId: Id
  weeks: number
  totalSteps: number
  completedSteps: number
  /** 0 a 1. Zero quando o mesociclo não tem treinos. */
  fraction: number
}

export type PlanProgress = {
  steps: PlanStep[]
  totalSteps: number
  completedSteps: number
  /** Primeiro treino ainda não concluído nem pulado, ou `null` se o plano acabou. */
  next: PlanStep | null
  /** Um item por mesociclo, na ordem do ciclo: base da barra de progresso segmentada. */
  mesocycles: MesocycleProgress[]
}

/** Chaves dos treinos já resolvidos (concluídos ou pulados) numa execução do ciclo. */
export function resolvedKeys(sessions: WorkoutSession[], runId: Id): Set<string> {
  const keys = new Set<string>()
  for (const session of sessions) {
    if (session.runId === runId && session.status !== 'in-progress') {
      keys.add(positionKey(session.position))
    }
  }
  return keys
}

export function getPlanProgress(
  cycle: TrainingCycle,
  sessions: WorkoutSession[],
  runId: Id,
): PlanProgress {
  const steps = flattenPlan(cycle)
  const resolved = resolvedKeys(sessions, runId)

  const completedSteps = steps.filter((step) => resolved.has(step.key)).length
  const next = steps.find((step) => !resolved.has(step.key)) ?? null

  const mesocycles = cycle.mesocycles.map((mesocycle): MesocycleProgress => {
    const own = steps.filter((step) => step.mesocycle.id === mesocycle.id)
    const done = own.filter((step) => resolved.has(step.key)).length
    return {
      mesocycleId: mesocycle.id,
      weeks: mesocycleWeekCount(mesocycle),
      totalSteps: own.length,
      completedSteps: done,
      fraction: own.length === 0 ? 0 : done / own.length,
    }
  })

  return { steps, totalSteps: steps.length, completedSteps, next, mesocycles }
}

/**
 * Sessão iniciada e ainda não finalizada deste treino, nesta semana. O id do treino se repete
 * em todas as semanas do bloco, por isso a comparação é pela posição completa no plano.
 */
export function findOpenSession(
  sessions: WorkoutSession[],
  runId: Id,
  position: PlanPosition,
): WorkoutSession | null {
  const key = positionKey(position)
  return (
    sessions.find(
      (session) =>
        session.runId === runId &&
        session.status === 'in-progress' &&
        positionKey(session.position) === key,
    ) ?? null
  )
}

/* ---------- Consistência do plano ---------- */

/** Problemas que a interface deve mostrar antes de o plano poder ser executado. */
export function planIssues(cycle: TrainingCycle): string[] {
  const issues: string[] = []

  if (cycle.deload && cycle.deload.workouts.length === 0) {
    issues.push('O template de deload não tem treinos.')
  }

  for (const mesocycle of cycle.mesocycles) {
    if (mesocycle.blocks.length === 0) {
      issues.push(`O mesociclo "${mesocycle.name}" não tem blocos.`)
    }
    for (const block of mesocycle.blocks) {
      const where = `Bloco "${block.name}" (${mesocycle.name})`
      if (block.workouts.length === 0) issues.push(`${where} não tem treinos.`)
      if (block.weeks.length === 0) issues.push(`${where} não tem semanas de trabalho.`)
      if (block.deload && !cycle.deload) {
        issues.push(`${where} usa deload, mas o ciclo não tem template de deload.`)
      }
    }
  }

  return issues
}
