import type { LegacyCycle, LegacyExercise, LegacyWorkoutTemplate } from './legacy'

/** Dados no formato antigo (v1), usados só nos testes. */

export function legacyExercise(
  id: string,
  name: string,
  detail: string,
  weight = 0,
  weightUnit = 'kg',
): LegacyExercise {
  return {
    id,
    name,
    detail,
    weightUnit,
    sets: [
      { reps: 12, weight, completed: true },
      { reps: 10, weight, completed: false },
      { reps: 10, weight, completed: false },
    ],
  }
}

export function legacyTemplate(
  overrides: Partial<LegacyWorkoutTemplate> = {},
): LegacyWorkoutTemplate {
  return { reps: [12, 10, 10], reserveReps: [2, 1, 0], restSeconds: 90, ...overrides }
}

/** Um ciclo com dois mesociclos: um completo (3 treinos, 4 semanas iguais) e um vazio. */
export function legacySampleCycle(): LegacyCycle {
  const trainingExercises = [
    [
      legacyExercise('e1', 'Supino reto com halteres', 'Peitoral · Peso livre', 20),
      legacyExercise('e2', 'Remada curvada', 'Costas · Barra', 40),
      legacyExercise('e3', '', 'Ombros'),
    ],
    [legacyExercise('e4', 'Agachamento', 'Quadríceps · Barra', 60)],
    [
      // Mesmo exercício do primeiro treino: não pode duplicar na biblioteca.
      legacyExercise('e5', 'supino reto com halteres', 'peitoral · peso livre', 22),
      legacyExercise('e6', 'Rosca direta', ''),
    ],
  ]
  const full = legacyTemplate({
    trainingExercises,
    trainingNames: ['Superiores A', 'Inferiores', ''],
  })

  return {
    id: 'cycle-max',
    name: 'MAX',
    mesocycles: [
      {
        id: 'meso-hyper',
        name: 'Hipertrofia',
        duration: 4,
        weeklyFrequency: 3,
        sameWeeks: true,
        weeklyTemplates: [full, full, full, full].map((template) => structuredClone(template)),
      },
      {
        id: 'meso-empty',
        name: 'Força',
        duration: 2,
        weeklyFrequency: 2,
        sameWeeks: false,
        weeklyTemplates: [
          legacyTemplate({ reps: [5, 5], reserveReps: [2] }),
          legacyTemplate({ reps: [4, 4], reserveReps: [1, 1], restSeconds: 180 }),
        ],
      },
    ],
  }
}
