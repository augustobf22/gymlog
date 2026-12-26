import { useState } from 'react'
import {
  getPlanProgress,
  positionKey,
  resolvedKeys,
  type Exercise,
  type TrainingCycle,
  type WorkoutSession,
} from '../domain'
import { plural } from '../lib/format'
import { BackLink, Screen } from '../components/Screen'
import { PageHeader } from '../components/PageHeader'
import { WorkoutModal } from '../components/WorkoutModal'

/** Todos os treinos do ciclo em ordem: bolinha vazia = pendente, com check = feito. */
export function ChecklistScreen({
  cycle,
  runId,
  sessions,
  exercises,
  onBack,
}: {
  cycle: TrainingCycle | null
  runId: string | null
  sessions: WorkoutSession[]
  exercises: Exercise[]
  onBack: () => void
}) {
  const [open, setOpen] = useState<Set<string> | null>(null)
  const [viewingKey, setViewingKey] = useState<string | null>(null)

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

  // Por padrão só o mesociclo do próximo treino fica aberto.
  const openIds = open ?? new Set([progress.next?.mesocycle.id ?? cycle.mesocycles[0]?.id ?? ''])
  const viewing = progress.steps.find((step) => step.key === viewingKey)
  const viewingSession = sessions.find(
    (session) => session.runId === runId && positionKey(session.position) === viewingKey,
  )
  const toggle = (id: string) => {
    const next = new Set(openIds)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    setOpen(next)
  }

  return (
    <Screen contentClassName="home-content">
      <BackLink label="Hoje" onClick={onBack} />
      <PageHeader
        eyebrow={`CICLO ${cycle.name.toUpperCase()}`}
        title="Treinos do ciclo"
        subtitle={`${plural(cycle.mesocycles.length, 'mesociclo', 'mesociclos')} · ${progress.completedSteps}/${plural(progress.totalSteps, 'treino', 'treinos')}`}
      />

      {cycle.mesocycles.map((mesocycle) => {
        const steps = progress.steps.filter((step) => step.mesocycle.id === mesocycle.id)
        const done = steps.filter((step) => resolved.has(step.key)).length
        const expanded = openIds.has(mesocycle.id)

        // Dentro do mesociclo: bloco › semana.
        const groups: { title: string; subtitle: string; steps: typeof steps }[] = []
        for (const step of steps) {
          const subtitle = step.block.name
          const title = step.isDeload ? 'Deload' : `Semana ${step.weekInBlock}`
          const last = groups[groups.length - 1]
          if (last && last.subtitle === subtitle && last.title === title) last.steps.push(step)
          else groups.push({ title, subtitle, steps: [step] })
        }

        return (
          <section key={mesocycle.id} className={`accordion${expanded ? ' open' : ''}`}>
            <button
              type="button"
              className="accordion-header"
              aria-expanded={expanded}
              onClick={() => toggle(mesocycle.id)}
            >
              <span className="accordion-copy">
                <strong>{mesocycle.name}</strong>
                <small>
                  {done}/{plural(steps.length, 'treino', 'treinos')}
                </small>
              </span>
              <span className="accordion-chevron" aria-hidden="true">
                {expanded ? '⌃' : '⌄'}
              </span>
            </button>

            {expanded && (
              <div className="accordion-body">
                {steps.length === 0 && <p className="home-last">Sem treinos neste mesociclo.</p>}
                {groups.map((group, index) => (
                  <div key={index} className="checklist-group">
                    <h2>
                      {group.subtitle} · {group.title}
                    </h2>
                    <ul>
                      {group.steps.map((step) => {
                        const isDone = resolved.has(step.key)
                        const wasSkipped = skipped.has(JSON.stringify(step.position))
                        const isNext = progress.next?.key === step.key
                        return (
                          <li key={step.key}>
                            <button
                              type="button"
                              className={`checklist-item${isDone ? ' done' : ''}${isNext ? ' next' : ''}`}
                              aria-haspopup="dialog"
                              onClick={() => setViewingKey(step.key)}
                            >
                              <span
                                className="checklist-dot"
                                role="img"
                                aria-label={isDone ? (wasSkipped ? 'Pulado' : 'Feito') : 'Pendente'}
                              >
                                {isDone ? (wasSkipped ? '−' : '✓') : ''}
                              </span>
                              <span className="checklist-name">{step.workout.name}</span>
                              {isDone && !wasSkipped && <small className="status-done">Concluído</small>}
                              {wasSkipped && <small className="status-skipped">Pulado</small>}
                              {isNext && <small className="next-pill">PRÓXIMO</small>}
                            </button>
                          </li>
                        )
                      })}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </section>
        )
      })}

      {viewing && (
        <WorkoutModal
          step={viewing}
          session={viewingSession}
          exercises={exercises}
          onClose={() => setViewingKey(null)}
        />
      )}
    </Screen>
  )
}
