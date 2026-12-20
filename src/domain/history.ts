import type { Id, LoggedSet, WorkoutSession } from './types'

/** Uma vez que o exercício foi feito (uma sessão concluída). */
export type ExerciseEntry = {
  sessionId: Id
  finishedAt: string
  workoutName: string
  sets: LoggedSet[]
  /** Maior carga entre as séries feitas. */
  topWeight: number
  /** Soma de carga × reps das séries feitas. */
  volume: number
}

/** Histórico de um exercício em ordem cronológica (só sessões concluídas, séries marcadas). */
export function exerciseHistory(sessions: WorkoutSession[], exerciseId: Id): ExerciseEntry[] {
  const entries: ExerciseEntry[] = []
  for (const session of sessions) {
    if (session.status !== 'completed' || !session.finishedAt) continue
    const sets = session.exercises
      .filter((logged) => logged.exerciseId === exerciseId)
      .flatMap((logged) => logged.sets.filter((set) => set.completed))
    if (sets.length === 0) continue
    entries.push({
      sessionId: session.id,
      finishedAt: session.finishedAt,
      workoutName: session.workoutName,
      sets,
      topWeight: Math.max(...sets.map((set) => set.weight)),
      volume: sets.reduce((sum, set) => sum + set.weight * set.reps, 0),
    })
  }
  return entries.sort((a, b) => a.finishedAt.localeCompare(b.finishedAt))
}

export type ExerciseSummary = {
  exerciseId: Id
  entries: number
  lastFinishedAt: string
  topWeight: number
}

/** Exercícios que já foram feitos, do mais recente para o mais antigo. */
export function exerciseSummaries(sessions: WorkoutSession[]): ExerciseSummary[] {
  const ids = new Set<Id>()
  for (const session of sessions) {
    if (session.status !== 'completed') continue
    for (const logged of session.exercises) if (logged.exerciseId) ids.add(logged.exerciseId)
  }
  const result: ExerciseSummary[] = []
  for (const exerciseId of ids) {
    const entries = exerciseHistory(sessions, exerciseId)
    if (entries.length === 0) continue
    result.push({
      exerciseId,
      entries: entries.length,
      lastFinishedAt: entries[entries.length - 1].finishedAt,
      topWeight: Math.max(...entries.map((entry) => entry.topWeight)),
    })
  }
  return result.sort((a, b) => b.lastFinishedAt.localeCompare(a.lastFinishedAt))
}
