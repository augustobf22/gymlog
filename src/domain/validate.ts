import type {
  AppData,
  Block,
  DeloadTemplate,
  Exercise,
  LoggedExercise,
  LoggedSet,
  Mesocycle,
  PlanPosition,
  Prescription,
  Run,
  Slot,
  TrainingCycle,
  WeekRef,
  Workout,
  WorkoutSession,
} from './types'

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function isNumberArray(value: unknown): value is number[] {
  return Array.isArray(value) && value.every((item) => Number.isFinite(item))
}

function isArrayOf<T>(value: unknown, guard: (item: unknown) => item is T): value is T[] {
  return Array.isArray(value) && value.every(guard)
}

const isString = (value: unknown): value is string => typeof value === 'string'
const isNullableString = (value: unknown): value is string | null =>
  value === null || typeof value === 'string'

export function isPrescription(value: unknown): value is Prescription {
  return (
    isRecord(value) &&
    isNumberArray(value.reps) &&
    isNumberArray(value.reserveReps) &&
    value.reps.length >= 1 &&
    value.reps.length === value.reserveReps.length &&
    (value.repsMax === undefined ||
      (isNumberArray(value.repsMax) && value.repsMax.length === value.reps.length)) &&
    Number.isFinite(value.restSeconds) &&
    (value.auxiliary === undefined || isPrescription(value.auxiliary))
  )
}

export function isExercise(value: unknown): value is Exercise {
  return (
    isRecord(value) &&
    isString(value.id) &&
    isString(value.name) &&
    isString(value.muscleGroup) &&
    isString(value.equipment) &&
    isString(value.weightUnit) &&
    (value.initialWeight === null || Number.isFinite(value.initialWeight)) &&
    typeof value.archived === 'boolean'
  )
}

function isSlot(value: unknown): value is Slot {
  return (
    isRecord(value) &&
    isString(value.id) &&
    isString(value.muscleGroup) &&
    (value.mode === 'free' || value.mode === 'fixed') &&
    isNullableString(value.exerciseId) &&
    (value.sets === undefined || value.sets === null || Number.isFinite(value.sets)) &&
    (value.auxiliary === undefined || typeof value.auxiliary === 'boolean')
  )
}

function isWorkout(value: unknown): value is Workout {
  return (
    isRecord(value) &&
    isString(value.id) &&
    isString(value.name) &&
    isArrayOf(value.slots, isSlot) &&
    (value.repsTarget === undefined ||
      (isRecord(value.repsTarget) &&
        Number.isFinite(value.repsTarget.min) &&
        Number.isFinite(value.repsTarget.max)))
  )
}

function isBlock(value: unknown): value is Block {
  return (
    isRecord(value) &&
    isString(value.id) &&
    isString(value.name) &&
    isArrayOf(value.workouts, isWorkout) &&
    isArrayOf(value.weeks, isPrescription) &&
    typeof value.deload === 'boolean'
  )
}

function isMesocycle(value: unknown): value is Mesocycle {
  return (
    isRecord(value) &&
    isString(value.id) &&
    isString(value.name) &&
    isArrayOf(value.blocks, isBlock)
  )
}

function isDeloadTemplate(value: unknown): value is DeloadTemplate {
  return (
    isRecord(value) &&
    isArrayOf(value.workouts, isWorkout) &&
    isPrescription(value.prescription)
  )
}

function isTrainingCycle(value: unknown): value is TrainingCycle {
  return (
    isRecord(value) &&
    isString(value.id) &&
    isString(value.name) &&
    isArrayOf(value.mesocycles, isMesocycle) &&
    (value.deload === null || isDeloadTemplate(value.deload))
  )
}

function isRun(value: unknown): value is Run {
  return (
    isRecord(value) &&
    isString(value.id) &&
    isString(value.cycleId) &&
    isString(value.startedAt) &&
    isNullableString(value.finishedAt)
  )
}

function isWeekRef(value: unknown): value is WeekRef {
  if (!isRecord(value)) return false
  if (value.kind === 'deload') return true
  return value.kind === 'work' && Number.isInteger(value.index)
}

function isPlanPosition(value: unknown): value is PlanPosition {
  return (
    isRecord(value) &&
    isString(value.mesocycleId) &&
    isString(value.blockId) &&
    isString(value.workoutId) &&
    isWeekRef(value.week)
  )
}

function isLoggedSet(value: unknown): value is LoggedSet {
  return (
    isRecord(value) &&
    Number.isFinite(value.reps) &&
    Number.isFinite(value.weight) &&
    typeof value.completed === 'boolean'
  )
}

function isLoggedExercise(value: unknown): value is LoggedExercise {
  return (
    isRecord(value) &&
    isString(value.slotId) &&
    isNullableString(value.exerciseId) &&
    isArrayOf(value.sets, isLoggedSet)
  )
}

function isSession(value: unknown): value is WorkoutSession {
  return (
    isRecord(value) &&
    isString(value.id) &&
    isString(value.runId) &&
    isString(value.cycleId) &&
    isPlanPosition(value.position) &&
    isString(value.workoutName) &&
    isPrescription(value.prescription) &&
    (value.status === 'in-progress' || value.status === 'completed' || value.status === 'skipped') &&
    isString(value.startedAt) &&
    isNullableString(value.finishedAt) &&
    isArrayOf(value.exercises, isLoggedExercise)
  )
}

export function isAppData(value: unknown): value is AppData {
  return (
    isRecord(value) &&
    value.version === 2 &&
    isArrayOf(value.cycles, isTrainingCycle) &&
    isArrayOf(value.exercises, isExercise) &&
    isArrayOf(value.runs, isRun) &&
    isArrayOf(value.sessions, isSession)
  )
}
