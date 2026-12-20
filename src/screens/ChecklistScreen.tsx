import { getPlanProgress, resolvedKeys, type TrainingCycle, type WorkoutSession } from '../domain'
import { plural } from '../lib/format'
import { BackLink, Screen } from '../components/Screen'

/** Todos os treinos do ciclo em ordem: bolinha vazia = pendente, com check = feito. */
export function ChecklistScreen({
  cycle,
  runId,
  sessions,
  onBack,
}: {
  cycle: TrainingCycle | null
  runId: string | null
  sessions: WorkoutSession[]
  onBack: () => void
}) {
  if (!cycle || !runId) {
    return (
      <Screen contentClassName="home-content">
        <BackLink label="Hoje" onClick={onBack} />
        <section className="home-empty">
          <h1>Treinos do ciclo</h1>
          <p>Nenhum ciclo em andamento. Inicie um ciclo na aba Plano.</p>
        </section>
      </Screen>
    )
  }

  const progress = getPlanProgress(cycle, sessions, runId)
  const resolved = resolvedKeys(sessions, runId)
  const skipped = new Set(
    sessions
      .filter((session) => session.runId === runId && session.status === 'skipped')
      .map((session) => session.position)
      .map((position) => JSON.stringify(position)),
  )

  // Agrupa em blocos consecutivos: mesociclo › bloco › semana.
  const groups: { title: string; subtitle: string; steps: typeof progress.steps }[] = []
  for (const step of progress.steps) {
    const subtitle = `${step.mesocycle.name} · ${step.block.name}`
    const title = step.isDeload ? 'Deload' : `Semana ${step.weekInBlock}`
    const last = groups[groups.length - 1]
    if (last && last.subtitle === subtitle && last.title === title) last.steps.push(step)
    else groups.push({ title, subtitle, steps: [step] })
  }

  return (
    <Screen contentClassName="home-content">
      <BackLink label="Hoje" onClick={onBack} />
      <header className="session-title">
        <h1>Treinos do ciclo</h1>
        <p>
          {cycle.name} · {progress.completedSteps}/{plural(progress.totalSteps, 'treino', 'treinos')}
        </p>
      </header>

      {groups.map((group, index) => (
        <section key={index} className="checklist-group">
          <h2>
            {group.title} <small>{group.subtitle}</small>
          </h2>
          <ul>
            {group.steps.map((step) => {
              const done = resolved.has(step.key)
              const wasSkipped = skipped.has(JSON.stringify(step.position))
              const isNext = progress.next?.key === step.key
              return (
                <li
                  key={step.key}
                  className={`checklist-item${done ? ' done' : ''}${isNext ? ' next' : ''}`}
                >
                  <span
                    className="checklist-dot"
                    role="img"
                    aria-label={done ? (wasSkipped ? 'Pulado' : 'Feito') : 'Pendente'}
                  >
                    {done ? (wasSkipped ? '–' : '✓') : ''}
                  </span>
                  <span>{step.workout.name}</span>
                  {wasSkipped && <small>pulado</small>}
                  {isNext && <small>próximo</small>}
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </Screen>
  )
}
