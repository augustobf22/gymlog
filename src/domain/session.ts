import { positionKey, type PlanStep } from './plan'
import { newId } from './factories'
import { repsRange, slotPrescription, targetFor } from './edit'
import type {
  Exercise,
  Id,
  LoggedExercise,
  LoggedSet,
  PlanPosition,
  Prescription,
  Run,
  TrainingCycle,
  Workout,
  WorkoutSession,
} from './types'

/* Funções puras do treino em execução. `now` é sempre passado de fora (ISO 8601), para
   que os testes não dependam do relógio. */

export function createRun(cycleId: Id, now: string): Run {
  return { id: newId('run'), cycleId, startedAt: now, finishedAt: null }
}

/** Execução em andamento mais recente (de um ciclo específico, se informado). */
export function activeRun(runs: Run[], cycleId?: Id): Run | null {
  const open = runs.filter((run) => run.finishedAt === null && (!cycleId || run.cycleId === cycleId))
  return open.length > 0 ? open[open.length - 1] : null
}

/* ---------- Histórico de um exercício ---------- */

export type PreviousPerformance = { sets: LoggedSet[]; finishedAt: string }

/** Última vez que o exercício foi feito (sessão concluída, com ao menos uma série marcada). */
export function previousPerformance(
  sessions: WorkoutSession[],
  exerciseId: Id,
): PreviousPerformance | null {
  let best: PreviousPerformance | null = null
  for (const session of sessions) {
    if (session.status !== 'completed' || !session.finishedAt) continue
    for (const logged of session.exercises) {
      if (logged.exerciseId !== exerciseId) continue
      const done = logged.sets.filter((set) => set.completed)
      if (done.length === 0) continue
      if (best === null || session.finishedAt > best.finishedAt) {
        best = { sets: done, finishedAt: session.finishedAt }
      }
    }
  }
  return best
}

/** Texto curto "20 kg × 12, 10, 8" para mostrar "última vez". */
export function describePerformance(previous: PreviousPerformance, unit = 'kg'): string {
  const weights = new Set(previous.sets.map((set) => set.weight))
  const reps = previous.sets.map((set) => set.reps).join(', ')
  if (weights.size === 1) return `${previous.sets[0].weight} ${unit} × ${reps}`
  return previous.sets.map((set) => `${set.weight} ${unit} × ${set.reps}`).join(' · ')
}

/* ---------- Séries ---------- */

/**
 * Séries iniciais de um exercício: reps da meta; carga da última vez na mesma série
 * (ou da última série feita), senão a carga inicial do exercício, senão 0.
 */
export function seedSets(
  prescription: Prescription,
  exercise: Pick<Exercise, 'initialWeight'> | undefined,
  previous: PreviousPerformance | null,
): LoggedSet[] {
  const fallback = previous
    ? previous.sets[previous.sets.length - 1].weight
    : (exercise?.initialWeight ?? 0)
  return prescription.reps.map((_, index) => ({
    reps: repsRange(prescription, index).min,
    weight: previous?.sets[index]?.weight ?? fallback,
    completed: false,
  }))
}

function loggedFor(
  slotId: Id,
  exercise: Exercise | undefined,
  prescription: Prescription,
  sessions: WorkoutSession[],
  auxiliary?: boolean,
): LoggedExercise {
  const previous = exercise ? previousPerformance(sessions, exercise.id) : null
  return {
    slotId,
    exerciseId: exercise?.id ?? null,
    sets: seedSets(prescription, exercise, previous),
    ...(auxiliary ? { auxiliary } : {}),
  }
}

/* ---------- Ciclo de vida da sessão ---------- */

/** Abre uma sessão para um treino do plano, já com os exercícios sugeridos de cada vaga. */
export function startSession(input: {
  run: Run
  step: PlanStep
  exercises: Exercise[]
  sessions: WorkoutSession[]
  now: string
}): WorkoutSession {
  const { run, step, exercises, sessions, now } = input
  return {
    id: newId('session'),
    runId: run.id,
    cycleId: run.cycleId,
    position: step.position,
    workoutName: step.workout.name,
    prescription: step.prescription,
    status: 'in-progress',
    startedAt: now,
    finishedAt: null,
    exercises: step.workout.slots.map((slot) =>
      loggedFor(
        slot.id,
        exercises.find((exercise) => exercise.id === slot.exerciseId),
        slotPrescription(step.prescription, slot),
        sessions,
        slot.auxiliary,
      ),
    ),
  }
}

/** Marca o treino como pulado (conta no progresso do plano, mas não entra no histórico). */
export function skipStep(run: Run, step: PlanStep, now: string): WorkoutSession {
  return {
    id: newId('session'),
    runId: run.id,
    cycleId: run.cycleId,
    position: step.position,
    workoutName: step.workout.name,
    prescription: step.prescription,
    status: 'skipped',
    startedAt: now,
    finishedAt: now,
    exercises: [],
  }
}

/**
 * Troca o exercício de uma vaga. Séries já marcadas ficam como estão; as demais
 * recebem a carga da última vez do novo exercício.
 */
export function swapExercise(
  session: WorkoutSession,
  slotId: Id,
  exercise: Exercise,
  allSessions: WorkoutSession[],
): WorkoutSession {
  const previous = previousPerformance(allSessions, exercise.id)
  return {
    ...session,
    exercises: session.exercises.map((logged) => {
      if (logged.slotId !== slotId) return logged
      const seeded = seedSets(targetFor(session.prescription, logged.auxiliary), exercise, previous)
      return {
        ...logged,
        exerciseId: exercise.id,
        sets: logged.sets.map((set, index) =>
          set.completed ? set : { ...set, weight: seeded[index]?.weight ?? seeded[seeded.length - 1].weight },
        ),
      }
    }),
  }
}

/** Acrescenta um exercício extra (fora do template) ao fim do treino. */
export function addExtraExercise(
  session: WorkoutSession,
  exercise: Exercise,
  allSessions: WorkoutSession[],
): WorkoutSession {
  const extra = loggedFor(newId('extra'), exercise, session.prescription, allSessions)
  return { ...session, exercises: [...session.exercises, extra] }
}

export function updateLoggedSet(
  session: WorkoutSession,
  slotId: Id,
  setIndex: number,
  update: Partial<LoggedSet>,
): WorkoutSession {
  return {
    ...session,
    exercises: session.exercises.map((logged) =>
      logged.slotId === slotId
        ? {
            ...logged,
            sets: logged.sets.map((set, index) => (index === setIndex ? { ...set, ...update } : set)),
          }
        : logged,
    ),
  }
}

export function addLoggedSet(session: WorkoutSession, slotId: Id): WorkoutSession {
  return {
    ...session,
    exercises: session.exercises.map((logged) => {
      if (logged.slotId !== slotId) return logged
      const last = logged.sets[logged.sets.length - 1]
      return {
        ...logged,
        sets: [...logged.sets, { reps: last?.reps ?? 10, weight: last?.weight ?? 0, completed: false }],
      }
    }),
  }
}

/** Remove a última série do exercício (sempre sobra ao menos uma). */
export function removeLoggedSet(session: WorkoutSession, slotId: Id): WorkoutSession {
  return {
    ...session,
    exercises: session.exercises.map((logged) =>
      logged.slotId === slotId && logged.sets.length > 1
        ? { ...logged, sets: logged.sets.slice(0, -1) }
        : logged,
    ),
  }
}

export function removeLoggedExercise(session: WorkoutSession, slotId: Id): WorkoutSession {
  return { ...session, exercises: session.exercises.filter((logged) => logged.slotId !== slotId) }
}

/** Exercícios com série marcada, mas sem exercício escolhido (impedem finalizar). */
export function unresolvedExercises(session: WorkoutSession): LoggedExercise[] {
  return session.exercises.filter(
    (logged) => logged.exerciseId === null && logged.sets.some((set) => set.completed),
  )
}

/**
 * Conclui a sessão. Descarta exercícios sem nenhuma série marcada (vagas que não foram
 * feitas) e séries não marcadas dos que foram feitos.
 */
export function finishSession(session: WorkoutSession, now: string): WorkoutSession {
  return {
    ...session,
    status: 'completed',
    finishedAt: now,
    exercises: session.exercises
      .map((logged) => ({ ...logged, sets: logged.sets.filter((set) => set.completed) }))
      .filter((logged) => logged.sets.length > 0 && logged.exerciseId !== null),
  }
}

/* ---------- Memória das vagas livres ---------- */

function workoutAt(cycle: TrainingCycle, position: PlanPosition): Workout | undefined {
  if (position.week.kind === 'deload') {
    return cycle.deload?.workouts.find((workout) => workout.id === position.workoutId)
  }
  return cycle.mesocycles
    .find((mesocycle) => mesocycle.id === position.mesocycleId)
    ?.blocks.find((block) => block.id === position.blockId)
    ?.workouts.find((workout) => workout.id === position.workoutId)
}

/**
 * Guarda, em cada vaga LIVRE do plano, o exercício escolhido nesta sessão, para vir
 * sugerido na próxima vez. Vagas fixas não mudam (trocar numa sessão é só um empréstimo).
 */
export function rememberSlotChoices(cycle: TrainingCycle, session: WorkoutSession): TrainingCycle {
  const target = workoutAt(cycle, session.position)
  if (!target) return cycle

  const choices = new Map(
    session.exercises
      .filter((logged) => logged.exerciseId !== null)
      .map((logged) => [logged.slotId, logged.exerciseId as Id]),
  )
  const apply = (workout: Workout): Workout =>
    workout.id !== target.id
      ? workout
      : {
          ...workout,
          slots: workout.slots.map((slot) =>
            slot.mode === 'free' && choices.has(slot.id)
              ? { ...slot, exerciseId: choices.get(slot.id) ?? null }
              : slot,
          ),
        }

  if (session.position.week.kind === 'deload') {
    return cycle.deload
      ? { ...cycle, deload: { ...cycle.deload, workouts: cycle.deload.workouts.map(apply) } }
      : cycle
  }
  return {
    ...cycle,
    mesocycles: cycle.mesocycles.map((mesocycle) =>
      mesocycle.id !== session.position.mesocycleId
        ? mesocycle
        : {
            ...mesocycle,
            blocks: mesocycle.blocks.map((block) =>
              block.id !== session.position.blockId
                ? block
                : { ...block, workouts: block.workouts.map(apply) },
            ),
          },
    ),
  }
}

/* ---------- Resumos para a interface ---------- */

export function sessionProgress(session: WorkoutSession): { done: number; total: number } {
  const sets = session.exercises.flatMap((logged) => logged.sets)
  return { done: sets.filter((set) => set.completed).length, total: sets.length }
}

/** Estimativa de duração em minutos (arredondada de 5 em 5): ~45 s por série + descanso. */
export function estimateMinutes(sets: number, restSeconds: number): number {
  const minutes = (sets * (restSeconds + 45)) / 60
  return Math.max(5, Math.round(minutes / 5) * 5)
}

/** Treino do plano ao qual a sessão pertence (se o plano ainda o contém). */
export function stepForSession(steps: PlanStep[], session: WorkoutSession): PlanStep | undefined {
  const key = positionKey(session.position)
  return steps.find((step) => step.key === key)
}

/**
 * Altera a carga de uma série e a repete nas séries seguintes que ainda não foram
 * marcadas. As anteriores e as já feitas não mudam; cada série seguinte pode ser
 * editada depois sem afetar as de trás.
 */
export function setWeightFrom(
  session: WorkoutSession,
  slotId: Id,
  setIndex: number,
  weight: number,
): WorkoutSession {
  return {
    ...session,
    exercises: session.exercises.map((logged) =>
      logged.slotId === slotId
        ? {
            ...logged,
            sets: logged.sets.map((set, index) =>
              index === setIndex || (index > setIndex && !set.completed) ? { ...set, weight } : set,
            ),
          }
        : logged,
    ),
  }
}
