/**
 * Modelo de dados do GymLog (versão 2).
 *
 * Hierarquia do plano:
 *   Ciclo → Mesociclo → Bloco → (semanas de trabalho + deload) → Treino → Vaga
 *
 * Regras que o modelo codifica:
 * - Um bloco tem UM conjunto de treinos (o "microciclo template"), definido uma vez.
 * - As semanas do bloco só diferem na prescrição (reps, reps em reserva, descanso).
 * - A prescrição vale para todos os exercícios de todos os treinos da semana.
 * - O deload é um template único por ciclo, compartilhado por todos os blocos.
 * - O que foi executado (sessões) fica separado do plano.
 */

export type Id = string

/** Prescrição de uma semana. O tamanho de `reps` define o número de séries. */
export type Prescription = {
  /** Reps alvo por série. */
  reps: number[]
  /** Reps em reserva (RIR) por série. Sempre do mesmo tamanho de `reps`. */
  reserveReps: number[]
  /**
   * Limite superior da faixa de reps por série (ex.: reps 10, repsMax 12 = "10–12").
   * Ausente ou igual a `reps` = meta fixa.
   */
  repsMax?: number[]
  restSeconds: number
  /** Meta das vagas auxiliares. Ausente = seguem a mesma meta das principais. */
  auxiliary?: Omit<Prescription, 'auxiliary'>
}

/** Exercício da biblioteca. Nunca é apagado de verdade, só arquivado (o histórico aponta para ele). */
export type Exercise = {
  id: Id
  name: string
  muscleGroup: string
  /** Ex.: "Peso livre". Vazio quando não informado. */
  equipment: string
  weightUnit: string
  /** Carga inicial sugerida enquanto não existe histórico do exercício. */
  initialWeight: number | null
  archived: boolean
}

/**
 * Vaga do treino.
 * - `free`: o exercício é escolhido na hora do treino; `exerciseId` guarda a última escolha (sugestão).
 * - `fixed`: o exercício é sempre o mesmo, sem perguntar.
 */
export type Slot = {
  id: Id
  muscleGroup: string
  mode: 'free' | 'fixed'
  exerciseId: Id | null
  /** Número de séries só desta vaga. Ausente/null = segue a prescrição do bloco. */
  sets?: number | null
  /** Exercício auxiliar: usa `Prescription.auxiliary` quando a semana tiver. */
  auxiliary?: boolean
}

/** Treino do template (ex.: "Superiores A"). */
export type Workout = {
  id: Id
  name: string
  slots: Slot[]
  /** Faixa de reps própria do treino. Substitui a da semana, em todas as séries. */
  repsTarget?: { min: number; max: number }
}

export type Block = {
  id: Id
  name: string
  /** Treinos da semana, definidos uma vez e repetidos em todas as semanas de trabalho. */
  workouts: Workout[]
  /** Progressão: uma prescrição por semana de trabalho (normalmente 3). */
  weeks: Prescription[]
  /** Se verdadeiro, o bloco termina com uma semana de deload (template do ciclo). */
  deload: boolean
}

export type Mesocycle = {
  id: Id
  name: string
  blocks: Block[]
}

/** Template de deload compartilhado por todos os blocos do ciclo. */
export type DeloadTemplate = {
  workouts: Workout[]
  prescription: Prescription
}

export type TrainingCycle = {
  id: Id
  name: string
  mesocycles: Mesocycle[]
  deload: DeloadTemplate | null
}

/** Semana dentro de um bloco: de trabalho (índice 0-based) ou o deload. */
export type WeekRef = { kind: 'work'; index: number } | { kind: 'deload' }

/** Ponto exato do plano onde um treino acontece. */
export type PlanPosition = {
  mesocycleId: Id
  blockId: Id
  week: WeekRef
  workoutId: Id
}

/** Execução de um ciclo (permite repetir o mesmo ciclo mais de uma vez). */
export type Run = {
  id: Id
  cycleId: Id
  startedAt: string
  finishedAt: string | null
}

export type LoggedSet = {
  reps: number
  weight: number
  completed: boolean
}

export type LoggedExercise = {
  slotId: Id
  /** `null` enquanto uma vaga livre ainda não teve o exercício escolhido. */
  exerciseId: Id | null
  sets: LoggedSet[]
  /** Copiado da vaga ao iniciar o treino. */
  auxiliary?: boolean
}

export type SessionStatus = 'in-progress' | 'completed' | 'skipped'

export type WorkoutSession = {
  id: Id
  runId: Id
  cycleId: Id
  position: PlanPosition
  /** Cópia do nome do treino no momento da sessão (o plano pode mudar depois). */
  workoutName: string
  /** Cópia da meta da semana no momento da sessão (reps, reps em reserva e descanso). */
  prescription: Prescription
  status: SessionStatus
  startedAt: string
  finishedAt: string | null
  exercises: LoggedExercise[]
}

export type AppData = {
  version: 2
  cycles: TrainingCycle[]
  exercises: Exercise[]
  runs: Run[]
  sessions: WorkoutSession[]
}
