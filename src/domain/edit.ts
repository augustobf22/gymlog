import { createPrescription, createWorkout, newId, normalizeLength } from './factories'
import { slug } from './text'
import type { Exercise, Prescription, Workout } from './types'

/* Funções puras para editar o plano. Nunca modificam o argumento: devolvem cópias. */

function clonePrescription(prescription: Prescription): Prescription {
  return {
    reps: [...prescription.reps],
    reserveReps: [...prescription.reserveReps],
    restSeconds: prescription.restSeconds,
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
