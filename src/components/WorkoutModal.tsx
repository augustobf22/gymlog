import {
  describeReps,
  slotPrescription,
  type Exercise,
  type PlanStep,
  type WorkoutSession,
} from '../domain'
import { useCloseRequest } from '../hooks/useCloseRequest'
import { plural } from '../lib/format'

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' })

function statusText(session: WorkoutSession | undefined): string {
  if (!session) return 'Pendente'
  if (session.status === 'in-progress') return 'Em andamento'
  const date = session.finishedAt ? ` em ${formatDate(session.finishedAt)}` : ''
  return `${session.status === 'skipped' ? 'Pulado' : 'Concluído'}${date}`
}

/**
 * Painel com um treino do ciclo: o que foi feito, se já foi concluído,
 * ou o que está planejado.
 */
export function WorkoutModal({
  step,
  session,
  exercises,
  onClose,
}: {
  step: PlanStep
  session: WorkoutSession | undefined
  exercises: Exercise[]
  onClose: () => void
}) {
  useCloseRequest(onClose)

  const find = (id: string | null) => exercises.find((exercise) => exercise.id === id)
  const done = session?.status === 'completed' ? session : null
  const { prescription } = step
  const week = step.isDeload ? 'Deload' : `Semana ${step.weekInBlock}`
  const title = done?.workoutName ?? step.workout.name

  return (
    <div className="sheet-overlay" role="presentation" onClick={onClose}>
      <section
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-label={`Treino ${title}`}
        onClick={(event) => event.stopPropagation()}
      >
        <header className="sheet-header">
          <div>
            <span className="cycle-label">
              {step.mesocycle.name} · {step.block.name} · {week}
            </span>
            <h2>{title}</h2>
          </div>
          <button type="button" className="sheet-close" onClick={onClose} aria-label="Fechar">
            ×
          </button>
        </header>

        <p className="workout-modal-meta">
          {statusText(session)}
          {!done &&
            ` · RIR ${prescription.reserveReps.join('/')} · ${prescription.restSeconds} s de descanso`}
        </p>

        <ul className="workout-modal-list">
          {done
            ? done.exercises.map((logged) => {
                const exercise = find(logged.exerciseId)
                return (
                  <li key={logged.slotId}>
                    <strong>{exercise?.name ?? 'Exercício removido'}</strong>
                    <small>
                      {logged.sets
                        .map((set) => `${set.reps} × ${set.weight} ${exercise?.weightUnit ?? 'kg'}`)
                        .join(' · ')}
                    </small>
                  </li>
                )
              })
            : step.workout.slots.map((slot) => {
                const planned = slotPrescription(prescription, slot)
                const exercise = find(slot.exerciseId)
                return (
                  <li key={slot.id}>
                    <strong>
                      {exercise?.name ??
                        (slot.mode === 'free' ? 'A escolher' : 'Sem exercício')}
                    </strong>
                    <small>
                      {slot.muscleGroup || 'Exercício'} ·{' '}
                      {plural(planned.reps.length, 'série', 'séries')} ·{' '}
                      {describeReps(planned, '/')} reps
                      {slot.auxiliary &&
                        ` · auxiliar, RIR ${planned.reserveReps.join('/')}, ${planned.restSeconds} s`}
                    </small>
                  </li>
                )
              })}
        </ul>
      </section>
    </div>
  )
}
