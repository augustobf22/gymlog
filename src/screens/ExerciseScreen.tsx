import { useState } from 'react'
import { exerciseHistory, type Exercise, type WorkoutSession } from '../domain'
import { LineChart } from '../components/LineChart'
import { BackLink, Screen } from '../components/Screen'
import { PageHeader } from '../components/PageHeader'
import { plural } from '../lib/format'

type Metric = 'topWeight' | 'volume'

const shortDate = (iso: string) =>
  new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })

/** Evolução de um exercício: gráfico (carga máxima ou volume) e lista de treinos. */
export function ExerciseScreen({
  exercise,
  sessions,
  backLabel,
  onBack,
}: {
  exercise: Exercise | undefined
  sessions: WorkoutSession[]
  backLabel: string
  onBack: () => void
}) {
  const [metric, setMetric] = useState<Metric>('topWeight')
  const entries = exercise ? exerciseHistory(sessions, exercise.id) : []
  const unit = exercise?.weightUnit ?? 'kg'

  const points = entries.map((entry) => ({ label: shortDate(entry.finishedAt), value: entry[metric] }))
  const first = entries[0]
  const last = entries[entries.length - 1]
  const delta = first && last ? last.topWeight - first.topWeight : 0

  return (
    <Screen contentClassName="home-content">
      <BackLink label={backLabel} onClick={onBack} />
      <PageHeader
        eyebrow="EVOLUÇÃO DO EXERCÍCIO"
        title={exercise?.name ?? 'Exercício'}
        subtitle={`${exercise?.muscleGroup ? `${exercise.muscleGroup} · ` : ''}${plural(entries.length, 'treino', 'treinos')}`}
      />

      {entries.length === 0 ? (
        <p className="home-last">Ainda não há treinos concluídos com este exercício.</p>
      ) : (
        <>
          <div className="metric-toggle" role="group" aria-label="Métrica do gráfico">
            <button type="button" aria-pressed={metric === 'topWeight'} onClick={() => setMetric('topWeight')}>
              Carga máxima
            </button>
            <button type="button" aria-pressed={metric === 'volume'} onClick={() => setMetric('volume')}>
              Volume
            </button>
          </div>

          <section className="chart-card">
            <span className="eyebrow">{metric === 'topWeight' ? 'CARGA MÁXIMA' : 'VOLUME'}</span>
            <p className="chart-headline">
              <strong>
                {Math.round(last[metric]).toLocaleString('pt-BR')} {metric === 'volume' ? `${unit} no total` : unit}
              </strong>
              {entries.length > 1 && metric === 'topWeight' && (
                <span className={`delta-badge ${delta >= 0 ? 'up' : 'down'}`}>
                  {delta >= 0 ? '+' : '−'}
                  {Math.abs(Math.round(delta * 10) / 10)} {unit} desde {shortDate(first.finishedAt)}
                </span>
              )}
            </p>
            <LineChart
              points={points}
              unit={unit}
              description={`${metric === 'topWeight' ? 'Carga máxima' : 'Volume'} de ${exercise?.name} ao longo de ${plural(entries.length, 'treino', 'treinos')}`}
            />
          </section>

          <section className="history-section">
            <h2>Treinos anteriores</h2>
            <ul className="history-list">
              {[...entries].reverse().map((entry, index) => (
                <li key={entry.sessionId}>
                  <div>
                    <strong>
                      {new Date(entry.finishedAt).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' })}
                    </strong>
                    <small>
                      {entry.workoutName} · {plural(entry.sets.length, 'série', 'séries')}
                    </small>
                    <small className="history-sets">
                      {entry.sets.map((set) => `${set.reps} × ${set.weight} ${unit}`).join(' · ')}
                    </small>
                  </div>
                  <span className={`history-weight${index === 0 ? ' latest' : ''}`}>
                    {entry.topWeight} {unit.toUpperCase()}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </Screen>
  )
}
