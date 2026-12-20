import { isNumberArray, isRecord } from './validate'

/**
 * Formato antigo (versão 1) salvo pelo App.tsx em `gymlog:cycles` (lista de ciclos)
 * e, mais antigo ainda, em `gymlog:cycle` (um único ciclo). Fica aqui só para ler
 * e migrar; o app novo não deve criar dados neste formato.
 */

export type LegacySet = {
  reps: number
  weight: number
  completed: boolean
}

export type LegacyExercise = {
  id: string
  name: string
  detail: string
  weightUnit: string
  sets: LegacySet[]
}

export type LegacyWorkoutTemplate = {
  reps: number[]
  reserveReps: number[]
  restSeconds: number
  exercises?: LegacyExercise[]
  trainingExercises?: LegacyExercise[][]
  trainingNames?: string[]
}

export type LegacyMesocycle = {
  id: string
  name: string
  duration: number
  weeklyFrequency: number
  sameWeeks: boolean
  weeklyTemplates: LegacyWorkoutTemplate[]
}

export type LegacyCycle = {
  id: string
  name: string
  mesocycles: LegacyMesocycle[]
}

function isLegacyExercise(value: unknown): value is LegacyExercise {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.name === 'string' &&
    typeof value.detail === 'string' &&
    typeof value.weightUnit === 'string' &&
    Array.isArray(value.sets) &&
    value.sets.every(
      (set) =>
        isRecord(set) &&
        Number.isFinite(set.reps) &&
        Number.isFinite(set.weight) &&
        typeof set.completed === 'boolean',
    )
  )
}

function isLegacyTemplate(value: unknown): value is LegacyWorkoutTemplate {
  return (
    isRecord(value) &&
    isNumberArray(value.reps) &&
    isNumberArray(value.reserveReps) &&
    Number.isFinite(value.restSeconds) &&
    (value.exercises === undefined ||
      (Array.isArray(value.exercises) && value.exercises.every(isLegacyExercise))) &&
    (value.trainingExercises === undefined ||
      (Array.isArray(value.trainingExercises) &&
        value.trainingExercises.every(
          (exercises) => Array.isArray(exercises) && exercises.every(isLegacyExercise),
        ))) &&
    (value.trainingNames === undefined ||
      (Array.isArray(value.trainingNames) &&
        value.trainingNames.every((name) => typeof name === 'string')))
  )
}

function isLegacyMesocycle(value: unknown): value is LegacyMesocycle {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.name === 'string' &&
    Number.isInteger(value.duration) &&
    Number.isInteger(value.weeklyFrequency) &&
    typeof value.sameWeeks === 'boolean' &&
    Array.isArray(value.weeklyTemplates) &&
    value.weeklyTemplates.length === value.duration &&
    value.weeklyTemplates.every(isLegacyTemplate)
  )
}

function isLegacyCycleData(value: unknown): value is Omit<LegacyCycle, 'id'> {
  return (
    isRecord(value) &&
    typeof value.name === 'string' &&
    Array.isArray(value.mesocycles) &&
    value.mesocycles.every(isLegacyMesocycle)
  )
}

function isLegacyCycle(value: unknown): value is LegacyCycle {
  return isRecord(value) && typeof value.id === 'string' && isLegacyCycleData(value)
}

function tryParse(raw: string): unknown {
  try {
    return JSON.parse(raw)
  } catch {
    return undefined
  }
}

/** Lê o conteúdo de `gymlog:cycles`. Devolve `null` se estiver inválido. */
export function parseLegacyCycles(raw: string): LegacyCycle[] | null {
  const parsed = tryParse(raw)
  if (!Array.isArray(parsed) || !parsed.every(isLegacyCycle)) return null
  return parsed
}

/** Lê o conteúdo de `gymlog:cycle` (ciclo único, sem id). Devolve `null` se estiver inválido. */
export function parseLegacySingleCycle(raw: string): LegacyCycle | null {
  const parsed = tryParse(raw)
  if (!isLegacyCycleData(parsed)) return null
  return { ...parsed, id: 'legacy-cycle' }
}
