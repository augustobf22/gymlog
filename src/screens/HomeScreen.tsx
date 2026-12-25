import { useState } from 'react'
import {
  describeReps,
  findActiveSession,
  getPlanProgress,
  planIssues,
  prescriptionForSlot,
  positionKey,
  resolvedKeys,
  type Exercise,
  type PlanStep,
  type Run,
  type TrainingCycle,
  type WorkoutSession,
} from '../domain'
import { BottomNav, type NavTab } from '../components/BottomNav'
import { PageHeader } from '../components/PageHeader'
import { ProgressBar } from '../components/ProgressBar'
import { Screen } from '../components/Screen'
import { plural, relativeDay } from '../lib/format'

function weekLabel(step: PlanStep): string {
  return step.isDeload ? 'Deload' : `Semana ${step.weekInBlock}`
}

export function HomeScreen({
  cycle,
  run,
  sessions,
  exercises,
  nowMs,
  message,
  onNavigate,
  onStart,
  onResume,
  onSkip,
  onFinishRun,
  onOpenChecklist,
  onOpenCalendar,
}: {
  /** Ciclo da execução em andamento (ou `null` se não há nenhuma). */
  cycle: TrainingCycle | null
  run: Run | null
  sessions: WorkoutSession[]
  exercises: Exercise[]
  nowMs: number
  message: string | null
  onNavigate: (tab: NavTab) => void
  onStart: (step: PlanStep) => void
  onResume: (session: WorkoutSession) => void
  onSkip: (step: PlanStep) => void
  onFinishRun: () => void
  onOpenChecklist: () => void
  onOpenCalendar: () => void
}) {
  const footer = <BottomNav active="home" onSelect={onNavigate} />
  const [pickedKey, setPickedKey] = useState<string | null>(null)
  const [choosing, setChoosing] = useState(false)

  if (!cycle || !run) {
    return (
      <Screen footer={footer} contentClassName="home-content">
        <section className="home-empty">
          <h1>Nenhum ciclo em andamento</h1>
          <p>Abra um ciclo na aba Plano e toque em “Iniciar ciclo” para começar a treinar.</p>
          <button type="button" className="primary-action" onClick={() => onNavigate('plan')}>
            Ir para o Plano
          </button>
        </section>
      </Screen>
    )
  }

  const progress = getPlanProgress(cycle, sessions, run.id)
  const issues = planIssues(cycle)
  const resolved = resolvedKeys(sessions, run.id)
  const next = progress.next
  const active = findActiveSession(sessions, run.id)

  if (next === null) {
    return (
      <Screen footer={footer} contentClassName="home-content">
        <ProgressBar cycle={cycle} progress={progress.mesocycles} activeMesocycleId={null} />
        <section className="home-empty">
          <h1>{progress.totalSteps === 0 ? 'Ciclo sem treinos' : 'Ciclo concluído'}</h1>
          <p>
            {progress.totalSteps === 0
              ? 'Adicione treinos ao plano para poder executá-lo.'
              : `Você passou por todos os ${plural(progress.totalSteps, 'treino', 'treinos')} do ciclo ${cycle.name}.`}
          </p>
          <button type="button" className="primary-action" onClick={onFinishRun}>
            Encerrar ciclo
          </button>
        </section>
      </Screen>
    )
  }

  // Treinos ainda pendentes na mesma semana do próximo treino: dá para escolher outro.
  const sameWeek = progress.steps.filter(
    (step) =>
      step.position.mesocycleId === next.position.mesocycleId &&
      step.position.blockId === next.position.blockId &&
      step.isDeload === next.isDeload &&
      step.weekNumber === next.weekNumber,
  )
  const pending = sameWeek.filter((step) => !resolved.has(step.key))
  const shown = (pickedKey && pending.find((step) => step.key === pickedKey)) || next

  const activeForShown = active && positionKey(active.position) === shown.key ? active : null

  const lastDone = sessions
    .filter((session) => session.runId === run.id && session.status === 'completed' && session.finishedAt)
    .sort((a, b) => (b.finishedAt ?? '').localeCompare(a.finishedAt ?? ''))[0]

  const exerciseName = (id: string | null) =>
    id ? exercises.find((exercise) => exercise.id === id)?.name : undefined

  const totalSets = shown.workout.slots.reduce(
    (sum, slot) => sum + prescriptionForSlot(shown.prescription, slot.sets).reps.length,
    0,
  )
  const today = new Date(nowMs)
    .toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })
    .replace('-feira', '')
    .toUpperCase()

  return (
    <Screen footer={footer} contentClassName="home-content">
      <PageHeader eyebrow={today} title="Hoje" />
      <ProgressBar
        cycle={cycle}
        progress={progress.mesocycles}
        activeMesocycleId={next.mesocycle.id}
      />
      <p className="home-position">
        {next.mesocycle.name} · {next.block.name} · {weekLabel(next)}
        <span>
          {' '}
          · {progress.completedSteps}/{progress.totalSteps} treinos
        </span>
      </p>

      {issues.length > 0 && (
        <div className="empty-card" role="alert">
          <p>{issues[0]}</p>
        </div>
      )}

      <section className="next-card" aria-label="Próximo treino">
        <span className="eyebrow">{shown.key === next.key ? 'PRÓXIMO TREINO' : 'TREINO ESCOLHIDO'}</span>
        <h1>{shown.workout.name}</h1>
        <p className="next-meta">
          {plural(shown.workout.slots.length, 'exercício', 'exercícios')} ·{' '}
          {plural(totalSets, 'série', 'séries')} · {describeReps(shown.prescription, '/')} reps
        </p>

        <ul className="next-slots">
          {shown.workout.slots.map((slot) => (
            <li key={slot.id}>
              <span>{slot.muscleGroup || 'Exercício'}</span>
              <small>
                {exerciseName(slot.exerciseId) ??
                  (slot.mode === 'free' ? 'a escolher' : 'sem exercício')}
              </small>
            </li>
          ))}
        </ul>

        <button
          type="button"
          className="primary-action"
          onClick={() => (activeForShown ? onResume(activeForShown) : onStart(shown))}
        >
          {activeForShown ? 'Continuar treino' : 'Iniciar treino'}
        </button>

        <div className="next-secondary">
          {pending.length > 1 && (
            <button type="button" onClick={() => setChoosing((value) => !value)}>
              Escolher outro treino
            </button>
          )}
          <button type="button" className="danger" onClick={() => onSkip(shown)}>
            Pular treino
          </button>
        </div>

        {choosing && (
          <ul className="choose-list">
            {pending.map((step) => (
              <li key={step.key}>
                <button
                  type="button"
                  className={step.key === shown.key ? 'selected' : ''}
                  onClick={() => {
                    setPickedKey(step.key)
                    setChoosing(false)
                  }}
                >
                  {step.workout.name}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="week-section">
        <div className="week-title">
          <h2>{next.isDeload ? 'Deload' : 'Nesta semana'}</h2>
          <button type="button" onClick={onOpenChecklist}>
            Ver todos os treinos
          </button>
        </div>
        <ul className="week-chips">
          {sameWeek.map((step) => {
            const state = resolved.has(step.key)
              ? 'done'
              : step.key === shown.key
                ? 'current'
                : 'pending'
            return (
              <li key={step.key} className={`week-chip ${state}`}>
                {state === 'done' ? '✓ ' : ''}
                {step.workout.name}
              </li>
            )
          })}
        </ul>
      </section>

      {lastDone && lastDone.finishedAt && (
        <button type="button" className="home-last-card" onClick={onOpenCalendar}>
          <span>
            Último treino: {lastDone.workoutName} · {relativeDay(lastDone.finishedAt, nowMs)}
          </span>
          <span aria-hidden="true">›</span>
        </button>
      )}

      {message && (
        <p className="storage-message" role="alert">
          {message}
        </p>
      )}
    </Screen>
  )
}
