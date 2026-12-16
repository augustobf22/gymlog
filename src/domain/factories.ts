import type {
  Block,
  DeloadTemplate,
  Mesocycle,
  Prescription,
  Slot,
  TrainingCycle,
  Workout,
} from './types'

/**
 * Gera um id único. Usa `getRandomValues` porque `crypto.randomUUID` só existe em
 * contextos seguros (https/localhost): abrir o app pelo IP da rede no celular, durante
 * o desenvolvimento, quebraria com `randomUUID`.
 */
export function newId(prefix: string): string {
  const bytes = new Uint8Array(8)
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes)
  } else {
    for (let index = 0; index < bytes.length; index += 1) {
      bytes[index] = Math.floor(Math.random() * 256)
    }
  }
  const random = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
  return `${prefix}-${Date.now().toString(36)}-${random}`
}

export function createPrescription(overrides: Partial<Prescription> = {}): Prescription {
  const reps = overrides.reps ? [...overrides.reps] : [12, 10, 10]
  const reserveReps = overrides.reserveReps ? [...overrides.reserveReps] : [2, 1, 0]
  return {
    reps,
    reserveReps: normalizeLength(reserveReps, reps.length),
    restSeconds: overrides.restSeconds ?? 90,
  }
}

export function createSlot(muscleGroup: string, exerciseId: string | null = null): Slot {
  return {
    id: newId('slot'),
    muscleGroup,
    mode: exerciseId ? 'fixed' : 'free',
    exerciseId,
  }
}

export function createWorkout(name: string, muscleGroups: string[] = []): Workout {
  return {
    id: newId('workout'),
    name,
    slots: muscleGroups.map((group) => createSlot(group)),
  }
}

/** Bloco padrão: 3 semanas de trabalho com a mesma prescrição inicial + deload. */
export function createBlock(name: string, workouts: Workout[] = []): Block {
  return {
    id: newId('block'),
    name,
    workouts,
    weeks: [createPrescription(), createPrescription(), createPrescription()],
    deload: true,
  }
}

export function createMesocycle(name: string): Mesocycle {
  return { id: newId('mesocycle'), name, blocks: [] }
}

export function createCycle(name: string): TrainingCycle {
  return { id: newId('cycle'), name, mesocycles: [], deload: null }
}

/** Grupos sugeridos para um deload full body (1 exercício por grupo). Editável pelo usuário. */
export const DEFAULT_DELOAD_MUSCLE_GROUPS = [
  'Peitoral',
  'Costas',
  'Ombros',
  'Quadríceps',
  'Posterior de coxa',
  'Panturrilha',
]

/** Deload padrão: 2 treinos full body, com menos séries e mais reps em reserva. */
export function createDeloadTemplate(
  muscleGroups: string[] = DEFAULT_DELOAD_MUSCLE_GROUPS,
): DeloadTemplate {
  return {
    workouts: [
      createWorkout('Full body A', muscleGroups),
      createWorkout('Full body B', muscleGroups),
    ],
    prescription: createPrescription({ reps: [10, 10], reserveReps: [4, 4], restSeconds: 90 }),
  }
}

/** Ajusta o tamanho de uma lista repetindo o último valor (ou 0) quando falta. */
export function normalizeLength(values: number[], length: number): number[] {
  const result = values.slice(0, length)
  const fill = values.length > 0 ? values[values.length - 1] : 0
  while (result.length < length) result.push(fill)
  return result
}
