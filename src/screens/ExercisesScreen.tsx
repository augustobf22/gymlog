import { exerciseSummaries, type Exercise, type WorkoutSession } from '../domain'
import { plural, relativeDay } from '../lib/format'
import { BackLink, Screen } from '../components/Screen'
import { PageHeader } from '../components/PageHeader'

/** Exercícios já feitos; tocar abre o gráfico de evolução. */
export function ExercisesScreen({
  sessions,
  exercises,
  nowMs,
  onOpen,
  onBack,
}: {
  sessions: WorkoutSession[]
  exercises: Exercise[]
  nowMs: number
  onOpen: (exerciseId: string) => void
  onBack: () => void
}) {
  const summaries = exerciseSummaries(sessions)
  return (
    <Screen contentClassName="home-content">
      <BackLink label="Hoje" onClick={onBack} />
      <PageHeader
        eyebrow="HISTÓRICO DE CARGAS"
        title="Evolução"
        subtitle="Escolha um exercício para ver a carga ao longo do tempo."
      />

      {summaries.length === 0 ? (
        <p className="home-last">Termine um treino para ver a evolução dos exercícios aqui.</p>
      ) : (
        <ul className="card-list exercise-index-list">
          {summaries.map((summary) => {
            const exercise = exercises.find((item) => item.id === summary.exerciseId)
            return (
              <li key={summary.exerciseId}>
                <button type="button" className="mini-card exercise-index-item" onClick={() => onOpen(summary.exerciseId)}>
                  <span className="mini-card-copy">
                    <strong>{exercise?.name ?? 'Exercício removido'}</strong>
                    <span>
                      {plural(summary.entries, 'treino', 'treinos')} · máx. {summary.topWeight}{' '}
                      {exercise?.weightUnit ?? 'kg'} · {relativeDay(summary.lastFinishedAt, nowMs)}
                    </span>
                  </span>
                  <span className="saved-cycle-arrow" aria-hidden="true">
                    ›
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </Screen>
  )
}
