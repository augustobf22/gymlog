import { describe, expect, it } from 'vitest'
import { legacyExercise, legacySampleCycle, legacyTemplate } from './fixtures'
import { migrateLegacyCycles, splitDetail } from './migrate'
import { planIssues, blockWeekCount, cycleWeekCount } from './plan'
import { isAppData } from './validate'

describe('splitDetail', () => {
  it('separa grupo muscular e equipamento', () => {
    expect(splitDetail('Peitoral · Peso livre')).toEqual({
      muscleGroup: 'Peitoral',
      equipment: 'Peso livre',
    })
  })

  it('usa "Sem categoria" quando está vazio', () => {
    expect(splitDetail('  ')).toEqual({ muscleGroup: 'Sem categoria', equipment: '' })
  })
})

describe('migrateLegacyCycles', () => {
  const { data, report } = migrateLegacyCycles([legacySampleCycle()])
  const cycle = data.cycles[0]
  const hyper = cycle.mesocycles[0]
  const block = hyper.blocks[0]

  it('gera dados válidos no modelo novo', () => {
    expect(isAppData(data)).toBe(true)
    expect(data.runs).toEqual([])
    expect(data.sessions).toEqual([])
    expect(cycle.deload).toBeNull()
  })

  it('vira um bloco por mesociclo, preservando a duração total em semanas', () => {
    expect(cycle.mesocycles).toHaveLength(2)
    expect(hyper.blocks).toHaveLength(1)
    expect(block.deload).toBe(false)
    expect(blockWeekCount(block)).toBe(4)
    expect(cycleWeekCount(cycle)).toBe(4 + 2)
  })

  it('mantém nomes de treinos e usa "Treino N" quando o nome está vazio', () => {
    expect(block.workouts.map((workout) => workout.name)).toEqual([
      'Superiores A',
      'Inferiores',
      'Treino 3',
    ])
  })

  it('exercício com nome vira vaga fixa; sem nome vira vaga livre', () => {
    const [first, second, third] = block.workouts[0].slots
    expect(first).toMatchObject({ mode: 'fixed', muscleGroup: 'Peitoral' })
    expect(second).toMatchObject({ mode: 'fixed', muscleGroup: 'Costas' })
    expect(third).toMatchObject({ mode: 'free', muscleGroup: 'Ombros', exerciseId: null })
  })

  it('não duplica exercícios na biblioteca (ignora maiúsculas e acentos)', () => {
    const names = data.exercises.map((exercise) => exercise.name)
    expect(names).toEqual([
      'Supino reto com halteres',
      'Remada curvada',
      'Agachamento',
      'Rosca direta',
    ])
    const supino = block.workouts[0].slots[0].exerciseId
    expect(block.workouts[2].slots[0].exerciseId).toBe(supino)
  })

  it('trata "Tríceps" e "triceps" como o mesmo exercício', () => {
    const input = legacySampleCycle()
    input.mesocycles[0].weeklyTemplates = [
      legacyTemplate({
        trainingExercises: [
          [
            legacyExercise('a', 'Tríceps na corda', 'Tríceps'),
            legacyExercise('b', 'triceps NA corda', 'triceps'),
          ],
        ],
      }),
    ]
    input.mesocycles[0].duration = 1
    input.mesocycles[0].weeklyFrequency = 1

    const migrated = migrateLegacyCycles([input]).data
    const [first, second] = migrated.cycles[0].mesocycles[0].blocks[0].workouts[0].slots

    expect(migrated.exercises).toHaveLength(1)
    expect(second.exerciseId).toBe(first.exerciseId)
  })

  it('guarda a primeira carga > 0 como carga inicial e a unidade', () => {
    const supino = data.exercises.find((exercise) => exercise.name.startsWith('Supino'))
    expect(supino).toMatchObject({ initialWeight: 20, weightUnit: 'kg', equipment: 'Peso livre' })
    const rosca = data.exercises.find((exercise) => exercise.name === 'Rosca direta')
    expect(rosca).toMatchObject({ initialWeight: null, muscleGroup: 'Sem categoria' })
  })

  it('converte cada semana em uma prescrição e iguala reps em reserva às séries', () => {
    expect(block.weeks).toHaveLength(4)
    expect(block.weeks[0]).toEqual({ reps: [12, 10, 10], reserveReps: [2, 1, 0], restSeconds: 90 })

    const strength = cycle.mesocycles[1].blocks[0]
    expect(strength.weeks[0]).toEqual({ reps: [5, 5], reserveReps: [2, 2], restSeconds: 90 })
    expect(strength.weeks[1]).toEqual({ reps: [4, 4], reserveReps: [1, 1], restSeconds: 180 })
  })

  it('mesociclo sem exercícios fica com treinos vazios, sem avisos', () => {
    const strength = cycle.mesocycles[1].blocks[0]
    expect(strength.workouts.map((workout) => workout.slots.length)).toEqual([0, 0])
    expect(report.warnings).toEqual([])
  })

  it('não modifica o objeto de entrada', () => {
    const input = [legacySampleCycle()]
    const snapshot = structuredClone(input)
    migrateLegacyCycles(input)
    expect(input).toEqual(snapshot)
  })

  it('é determinística: migrar duas vezes gera exatamente o mesmo resultado', () => {
    expect(migrateLegacyCycles([legacySampleCycle()]).data).toEqual(data)
  })

  it('gera ids únicos', () => {
    const ids = [
      ...block.workouts.map((workout) => workout.id),
      ...block.workouts.flatMap((workout) => workout.slots.map((slot) => slot.id)),
      ...data.exercises.map((exercise) => exercise.id),
    ]
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('o plano migrado não tem problemas de consistência', () => {
    const issues = planIssues(cycle)
    expect(issues).toEqual([])
  })
})

describe('migrateLegacyCycles com semanas diferentes', () => {
  it('mantém a estrutura da primeira semana com exercícios e avisa', () => {
    const base = legacySampleCycle()
    const meso = base.mesocycles[0]
    meso.sameWeeks = false
    meso.weeklyTemplates[2] = legacyTemplate({
      trainingNames: ['Outro treino'],
      trainingExercises: [[legacyExercise('x1', 'Leg press', 'Quadríceps')]],
    })

    const { data, report } = migrateLegacyCycles([base])
    const block = data.cycles[0].mesocycles[0].blocks[0]

    expect(block.workouts[0].name).toBe('Superiores A')
    expect(block.weeks).toHaveLength(4)
    expect(report.warnings).toHaveLength(1)
    expect(report.warnings[0]).toContain('Hipertrofia')
    expect(report.warnings[0]).toContain('Semana 1')
  })

  it('usa a primeira semana que tem exercícios quando a primeira está vazia', () => {
    const base = legacySampleCycle()
    const meso = base.mesocycles[0]
    const filled = meso.weeklyTemplates[0]
    meso.weeklyTemplates[0] = legacyTemplate()
    meso.weeklyTemplates[1] = filled

    const { data, report } = migrateLegacyCycles([base])
    const block = data.cycles[0].mesocycles[0].blocks[0]

    expect(block.workouts[0].slots.length).toBeGreaterThan(0)
    expect(report.warnings[0]).toContain('Semana 2')
  })

  it('aceita o formato antigo em que só `exercises` (primeiro treino) existia', () => {
    const base = legacySampleCycle()
    base.mesocycles[0].weeklyTemplates = Array.from({ length: 4 }, () =>
      legacyTemplate({ exercises: [legacyExercise('only', 'Barra fixa', 'Costas')] }),
    )
    base.mesocycles[0].weeklyFrequency = 1

    const { data } = migrateLegacyCycles([base])
    const [workout] = data.cycles[0].mesocycles[0].blocks[0].workouts

    expect(workout.name).toBe('Treino 1')
    expect(workout.slots).toHaveLength(1)
  })
})
