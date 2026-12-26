import { createPrescription, createWorkout, newId, normalizeLength } from './factories'
import { slug } from './text'
import type { Exercise, Prescription, Workout, Slot } from './types'

/** Máximo de treinos distintos por semana de um bloco. */
export const MAX_WORKOUTS_PER_WEEK = 7

/* Funções puras para editar o plano. Nunca modificam o argumento: devolvem cópias. */

function clonePrescription(prescription: Prescription): Prescription {
  return {
    reps: [...prescription.reps],
    reserveReps: [...prescription.reserveReps],
    ...(prescription.repsMax ? { repsMax: [...prescription.repsMax] } : {}),
    restSeconds: prescription.restSeconds,
    ...(prescription.auxiliary ? { auxiliary: clonePrescription(prescription.auxiliary) } : {}),
  }
}

/** Muda o número de semanas de trabalho; as novas semanas copiam a última prescrição. */
export function resizeWeeks(weeks: Prescription[], count: number): Prescription[] {
  const target = Math.max(1, Math.floor(count))
  const result = weeks.slice(0, target).map(clonePrescription)
  const template = weeks.length > 0 ? weeks[weeks.length - 1] : createPrescription()
  while (result.length < target) result.push(clonePrescription(template))
  return result
}

/** Muda o número de treinos da semana; os novos se chamam "Treino N". */
export function resizeWorkouts(workouts: Workout[], count: number): Workout[] {
  const target = Math.max(1, Math.floor(count))
  const result = workouts.slice(0, target)
  while (result.length < target) result.push(createWorkout(`Treino ${result.length + 1}`))
  return result
}

/** Muda o número de séries; a nova série repete os valores da última. */
export function resizeSeries(prescription: Prescription, count: number): Prescription {
  const target = Math.max(1, Math.floor(count))
  return {
    ...prescription,
    reps: normalizeLength(prescription.reps, target),
    reserveReps: normalizeLength(prescription.reserveReps, target),
    ...(prescription.repsMax ? { repsMax: normalizeLength(prescription.repsMax, target) } : {}),
  }
}

/** Faixa de reps de uma série: `max` é igual a `min` quando a meta é fixa. */
export function repsRange(prescription: Prescription, index: number): { min: number; max: number } {
  const last = prescription.reps.length - 1
  const at = Math.min(Math.max(index, 0), last)
  const min = prescription.reps[at]
  const max = Math.max(prescription.repsMax?.[at] ?? min, min)
  return { min, max }
}

/** "10–12" para faixas, "10" para meta fixa. */
export function formatRepsRange(range: { min: number; max: number }): string {
  return range.max > range.min ? `${range.min}–${range.max}` : String(range.min)
}

/** Resumo das metas de reps de todas as séries (ex.: "10–12 / 8–10"). */
export function describeReps(prescription: Prescription, separator = ' / '): string {
  return prescription.reps
    .map((_, index) => formatRepsRange(repsRange(prescription, index)))
    .join(separator)
}

/** Prescrição de uma vaga: com `sets` definido, ajusta o número de séries (repete a última). */
export function prescriptionForSlot(
  prescription: Prescription,
  sets: number | null | undefined,
): Prescription {
  if (!sets || sets < 1 || sets === prescription.reps.length) return prescription
  return resizeSeries(prescription, sets)
}

/** Meta principal ou auxiliar da semana. */
export function targetFor(prescription: Prescription, auxiliary?: boolean): Prescription {
  return (auxiliary && prescription.auxiliary) || prescription
}

/** Meta de uma vaga: principal ou auxiliar, com o número de séries da vaga. */
export function slotPrescription(
  prescription: Prescription,
  slot?: Pick<Slot, 'sets' | 'auxiliary'>,
): Prescription {
  return prescriptionForSlot(targetFor(prescription, slot?.auxiliary), slot?.sets)
}

/** Meta da semana com a faixa de reps do treino, se ele tiver uma. */
export function prescriptionForWorkout(
  prescription: Prescription,
  workout: Pick<Workout, 'repsTarget'>,
): Prescription {
  const target = workout.repsTarget
  if (!target) return prescription
  const apply = <T extends Omit<Prescription, 'auxiliary'>>(item: T): T => ({
    ...item,
    reps: item.reps.map(() => target.min),
    repsMax: item.reps.map(() => Math.max(target.min, target.max)),
  })
  const { auxiliary } = prescription
  return { ...apply(prescription), ...(auxiliary ? { auxiliary: apply(auxiliary) } : {}) }
}

/** Cópia de um treino com ids novos (treino e vagas) e nome "… (cópia)". */
export function duplicateWorkout(workout: Workout): Workout {
  return {
    ...workout,
    id: newId('workout'),
    name: `${workout.name} (cópia)`,
    slots: workout.slots.map((slot) => ({ ...slot, id: newId('slot') })),
  }
}

export function replaceAt<T>(items: T[], index: number, value: T): T[] {
  return items.map((item, position) => (position === index ? value : item))
}

export function removeAt<T>(items: T[], index: number): T[] {
  return items.filter((_, position) => position !== index)
}

/** Move um item de `from` para `to`. Fora dos limites, devolve a lista como está. */
export function moveItem<T>(items: T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= items.length || to >= items.length) {
    return items
  }
  const result = [...items]
  const [moved] = result.splice(from, 1)
  result.splice(to, 0, moved)
  return result
}

/* ---------- Biblioteca de exercícios ---------- */

export type NewExercise = {
  name: string
  muscleGroup: string
  equipment?: string
  weightUnit?: string
}

function sameExercise(exercise: Exercise, name: string, muscleGroup: string): boolean {
  return slug(exercise.name) === slug(name) && slug(exercise.muscleGroup) === slug(muscleGroup)
}

/**
 * Procura na biblioteca um exercício com o mesmo nome e grupo (ignorando maiúsculas e
 * acentos). Se achar, reaproveita (e desarquiva); senão cria um novo.
 */
export function findOrCreateExercise(
  exercises: Exercise[],
  input: NewExercise,
): { exercises: Exercise[]; exercise: Exercise } {
  const name = input.name.trim()
  const muscleGroup = input.muscleGroup.trim() || 'Sem categoria'

  const existing = exercises.find((exercise) => sameExercise(exercise, name, muscleGroup))
  if (existing) {
    if (!existing.archived) return { exercises, exercise: existing }
    const restored = { ...existing, archived: false }
    return {
      exercises: exercises.map((item) => (item.id === existing.id ? restored : item)),
      exercise: restored,
    }
  }

  const exercise: Exercise = {
    id: newId('exercise'),
    name,
    muscleGroup,
    equipment: input.equipment?.trim() ?? '',
    weightUnit: input.weightUnit?.trim() || 'kg',
    initialWeight: null,
    archived: false,
  }
  return { exercises: [...exercises, exercise], exercise }
}
