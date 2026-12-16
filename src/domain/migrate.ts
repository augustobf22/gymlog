import { normalizeLength } from './factories'
import type {
  LegacyCycle,
  LegacyExercise,
  LegacyMesocycle,
  LegacyWorkoutTemplate,
} from './legacy'
import type {
  AppData,
  Block,
  Exercise,
  Mesocycle,
  Prescription,
  Slot,
  TrainingCycle,
  Workout,
} from './types'

export type MigrationReport = {
  /** Avisos sobre dados que não couberam no modelo novo e foram simplificados. */
  warnings: string[]
}

/**
 * Converte os ciclos do formato antigo para o modelo novo.
 *
 * É determinística (sem aleatoriedade nem relógio): migrar duas vezes os mesmos dados
 * gera exatamente os mesmos ids. Isso garante que nada que referencie esses ids
 * (sessões futuras, por exemplo) quebre caso a migração rode de novo.
 *
 * Como cada mesociclo antigo vira UM bloco com as mesmas semanas, a duração total do
 * plano não muda. O deload não existia antes, então não é inventado.
 */
export function migrateLegacyCycles(legacyCycles: LegacyCycle[]): {
  data: AppData
  report: MigrationReport
} {
  const warnings: string[] = []
  const library = new ExerciseLibrary()

  const cycles = legacyCycles.map((legacy): TrainingCycle => ({
    id: legacy.id,
    name: legacy.name,
    mesocycles: legacy.mesocycles.map((mesocycle) =>
      migrateMesocycle(mesocycle, library, warnings),
    ),
    deload: null,
  }))

  return {
    data: { version: 2, cycles, exercises: library.list(), runs: [], sessions: [] },
    report: { warnings },
  }
}

/* ---------- Mesociclo → Mesociclo com um Bloco ---------- */

type LegacyWorkout = { name: string; exercises: LegacyExercise[] }

function legacyWorkouts(template: LegacyWorkoutTemplate, frequency: number): LegacyWorkout[] {
  return Array.from({ length: Math.max(frequency, 0) }, (_, index) => ({
    name: template.trainingNames?.[index]?.trim() || `Treino ${index + 1}`,
    exercises:
      template.trainingExercises?.[index] ??
      (index === 0 ? template.exercises : undefined) ??
      [],
  }))
}

function signature(workouts: LegacyWorkout[]): string {
  return JSON.stringify(
    workouts.map((workout) => [
      workout.name,
      workout.exercises.map((exercise) => [exercise.name.trim(), exercise.detail.trim()]),
    ]),
  )
}

function migrateMesocycle(
  legacy: LegacyMesocycle,
  library: ExerciseLibrary,
  warnings: string[],
): Mesocycle {
  const perWeek = legacy.weeklyTemplates.map((template) =>
    legacyWorkouts(template, legacy.weeklyFrequency),
  )

  // A estrutura vem da primeira semana que tenha algum exercício (ou da primeira, se nenhuma tem).
  const chosenIndex = Math.max(
    perWeek.findIndex((workouts) => workouts.some((workout) => workout.exercises.length > 0)),
    0,
  )
  const chosen = perWeek[chosenIndex] ?? []

  const chosenSignature = signature(chosen)
  if (perWeek.some((workouts) => signature(workouts) !== chosenSignature)) {
    warnings.push(
      `Mesociclo "${legacy.name}": as semanas tinham treinos diferentes entre si. ` +
        `Foi mantida a estrutura da Semana ${chosenIndex + 1} para todas as semanas.`,
    )
  }

  const blockId = `${legacy.id}-block-1`
  const workouts = chosen.map((workout, workoutIndex): Workout => {
    const workoutId = `${blockId}-workout-${workoutIndex + 1}`
    return {
      id: workoutId,
      name: workout.name,
      slots: workout.exercises.map((exercise, slotIndex) =>
        migrateExercise(exercise, `${workoutId}-slot-${slotIndex + 1}`, library),
      ),
    }
  })

  const block: Block = {
    id: blockId,
    name: 'Bloco 1',
    workouts,
    weeks: legacy.weeklyTemplates.map(toPrescription),
    deload: false,
  }

  return { id: legacy.id, name: legacy.name, blocks: [block] }
}

function toPrescription(template: LegacyWorkoutTemplate): Prescription {
  return {
    reps: [...template.reps],
    reserveReps: normalizeLength(template.reserveReps, template.reps.length),
    restSeconds: template.restSeconds,
  }
}

/** Exercício com nome vira vaga fixa; sem nome (ainda não preenchido) vira vaga livre. */
function migrateExercise(
  exercise: LegacyExercise,
  slotId: string,
  library: ExerciseLibrary,
): Slot {
  const { muscleGroup, equipment } = splitDetail(exercise.detail)
  const name = exercise.name.trim()

  if (!name) {
    return { id: slotId, muscleGroup, mode: 'free', exerciseId: null }
  }

  const stored = library.getOrCreate({
    name,
    muscleGroup,
    equipment,
    weightUnit: exercise.weightUnit.trim() || 'kg',
    initialWeight: exercise.sets.find((set) => set.weight > 0)?.weight ?? null,
  })
  return { id: slotId, muscleGroup, mode: 'fixed', exerciseId: stored.id }
}

/** "Peitoral · Peso livre" → grupo "Peitoral", equipamento "Peso livre". */
export function splitDetail(detail: string): { muscleGroup: string; equipment: string } {
  const parts = detail
    .split('·')
    .map((part) => part.trim())
    .filter(Boolean)
  return {
    muscleGroup: parts[0] ?? 'Sem categoria',
    equipment: parts.slice(1).join(' · '),
  }
}

/* ---------- Biblioteca de exercícios (sem duplicatas) ---------- */

function slug(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

type ExerciseInput = Omit<Exercise, 'id' | 'archived'>

class ExerciseLibrary {
  private readonly byKey = new Map<string, Exercise>()
  private readonly usedIds = new Set<string>()

  getOrCreate(input: ExerciseInput): Exercise {
    const key = `${slug(input.name) || input.name.toLowerCase()}|${slug(input.muscleGroup) || input.muscleGroup.toLowerCase()}`
    const existing = this.byKey.get(key)
    if (existing) return existing

    const baseId = `exercise-${slug(input.name) || 'sem-nome'}-${slug(input.muscleGroup) || 'sem-grupo'}`
    let id = baseId
    for (let attempt = 2; this.usedIds.has(id); attempt += 1) id = `${baseId}-${attempt}`

    const exercise: Exercise = { ...input, id, archived: false }
    this.usedIds.add(id)
    this.byKey.set(key, exercise)
    return exercise
  }

  list(): Exercise[] {
    return [...this.byKey.values()]
  }
}
