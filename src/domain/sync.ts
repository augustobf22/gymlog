import { repsRange, slotPrescription } from './edit'
import { flattenPlan, type PlanStep } from './plan'
import { stepForSession } from './session'
import type { AppData, LoggedSet, Prescription, WorkoutSession } from './types'

const sameList = (a: number[], b: number[]) =>
  a.length === b.length && a.every((value, index) => value === b[index])

function samePrescription(a: Prescription, b: Prescription): boolean {
  const limits = (item: Prescription) => item.reps.map((_, index) => repsRange(item, index).max)
  return (
    sameList(a.reps, b.reps) &&
    sameList(limits(a), limits(b)) &&
    sameList(a.reserveReps, b.reserveReps) &&
    a.restSeconds === b.restSeconds &&
    (a.auxiliary && b.auxiliary
      ? samePrescription(a.auxiliary, b.auxiliary)
      : a.auxiliary === b.auxiliary)
  )
}

/** Ajusta as séries ainda não marcadas à nova meta. O que o usuário já mudou fica. */
function syncSets(sets: LoggedSet[], before: Prescription, after: Prescription): LoggedSet[] {
  const updated = sets.map((set, index) =>
    !set.completed && set.reps === repsRange(before, index).min
      ? { ...set, reps: repsRange(after, index).min }
      : set,
  )
  // Número de séries: só acompanha o plano se o usuário não acrescentou nem removeu séries.
  if (sets.length !== before.reps.length) return updated
  const lastCompleted = sets.reduce((last, set, index) => (set.completed ? index : last), -1)
  const count = Math.max(after.reps.length, lastCompleted + 1)
  const weight = sets[sets.length - 1]?.weight ?? 0
  return Array.from(
    { length: count },
    (_, index) =>
      updated[index] ?? { reps: repsRange(after, index).min, weight, completed: false },
  )
}

/** Leva a meta atual do plano para um treino em andamento. */
export function syncSession(session: WorkoutSession, step: PlanStep): WorkoutSession {
  if (session.status !== 'in-progress') return session
  const slotOf = (slotId: string) => step.workout.slots.find((slot) => slot.id === slotId)
  const sameRoles = session.exercises.every((logged) => {
    const slot = slotOf(logged.slotId)
    return !slot || Boolean(slot.auxiliary) === Boolean(logged.auxiliary)
  })
  if (sameRoles && samePrescription(session.prescription, step.prescription)) return session
  return {
    ...session,
    prescription: step.prescription,
    exercises: session.exercises.map((logged) => {
      const slot = slotOf(logged.slotId)
      const auxiliary = slot ? slot.auxiliary : logged.auxiliary
      return {
        ...logged,
        ...(slot ? { auxiliary: Boolean(auxiliary) } : {}),
        sets: syncSets(
          logged.sets,
          slotPrescription(session.prescription, { sets: slot?.sets, auxiliary: logged.auxiliary }),
          slotPrescription(step.prescription, { sets: slot?.sets, auxiliary }),
        ),
      }
    }),
  }
}

/** Atualiza todos os treinos em andamento. Devolve o mesmo objeto se nada mudou. */
export function syncOpenSessions(data: AppData): AppData {
  let changed = false
  const sessions = data.sessions.map((session) => {
    if (session.status !== 'in-progress') return session
    const cycle = data.cycles.find((item) => item.id === session.cycleId)
    const step = cycle ? stepForSession(flattenPlan(cycle), session) : undefined
    const next = step ? syncSession(session, step) : session
    if (next !== session) changed = true
    return next
  })
  return changed ? { ...data, sessions } : data
}
