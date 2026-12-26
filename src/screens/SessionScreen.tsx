import { Icon } from '../components/Icon'
import { useEffect, useRef, useState } from 'react'
import checkIcon from '../assets/figma/workout-check.svg'
import chevronDown from '../assets/figma/workout-chevron-down.svg'
import chevronUp from '../assets/figma/workout-chevron-up.svg'
import restIcon from '../assets/figma/workout-rest.svg'
import {
  addExtraExercise,
  addLoggedSet,
  describePerformance,
  describeReps,
  estimateMinutes,
  formatRepsRange,
  previousPerformance,
  removeLoggedExercise,
  removeLoggedSet,
  repsRange,
  sessionProgress,
  setWeightFrom,
  swapExercise,
  targetFor,
  unresolvedExercises,
  updateLoggedSet,
  type Exercise,
  type Id,
  type LoggedExercise,
  type NewExercise,
  type PlanStep,
  type WorkoutSession,
} from '../domain'
import { BackLink, Screen } from '../components/Screen'
import { EditableNumber } from '../components/NumericField'
import { ExercisePicker } from '../components/ExercisePicker'
import { useHoldRepeat } from '../hooks/useHoldRepeat'
import { formatClock, plural } from '../lib/format'

type PickerTarget = { kind: 'slot'; slotId: Id; muscleGroup: string } | { kind: 'extra' }

function Stepper({
  label,
  value,
  unit,
  step,
  max,
  onChange,
}: {
  label: string
  value: number
  unit: string
  step: number
  max: number
  onChange: (value: number) => void
}) {
  const round = (n: number) => Math.round(n * 100) / 100
  // Valor "em voo": segurar o botão dispara vários passos antes de a tela re-renderizar.
  const current = useRef(value)
  useEffect(() => {
    current.current = value
  })
  const nudge = (delta: number) => {
    const next = Math.min(max, Math.max(0, round(current.current + delta)))
    if (next === current.current) return
    current.current = next
    onChange(next)
  }
  const minus = useHoldRepeat(() => nudge(-step))
  const plus = useHoldRepeat(() => nudge(step))

  return (
    <div className="set-stepper">
      <button type="button" aria-label={`Diminuir ${label}`} {...minus}>
        −
      </button>
      <EditableNumber
        label={label}
        value={value}
        min={0}
        max={max}
        step={step}
        className="set-stepper-input"
        disabled={false}
        onChange={onChange}
      />
      <small>{unit}</small>
      <button type="button" aria-label={`Aumentar ${label}`} {...plus}>
        +
      </button>
    </div>
  )
}

export function SessionScreen({
  session,
  step,
  exercises,
  allSessions,
  onChange,
  onCreateExercise,
  onFinish,
  onDiscard,
  onBack,
}: {
  session: WorkoutSession
  /** Treino correspondente no plano (pode não existir mais se o plano foi editado). */
  step: PlanStep | undefined
  exercises: Exercise[]
  allSessions: WorkoutSession[]
  onChange: (next: WorkoutSession) => void
  onCreateExercise: (input: NewExercise) => Exercise
  onFinish: () => void
  onDiscard: () => void
  onBack: () => void
}) {
  const { prescription } = session
  const [picker, setPicker] = useState<PickerTarget | null>(null)
  const [expandedSlot, setExpandedSlot] = useState<Id | null>(
    () => session.exercises.find((logged) => logged.sets.some((set) => !set.completed))?.slotId ?? null,
  )
  const [timer, setTimer] = useState<{ endsAt: number; now: number } | null>(null)
  const [problem, setProblem] = useState<string | null>(null)

  const running = timer !== null && timer.now < timer.endsAt
  useEffect(() => {
    if (!running) return
    const id = window.setInterval(
      () => setTimer((current) => (current ? { ...current, now: Date.now() } : current)),
      250,
    )
    return () => window.clearInterval(id)
  }, [running])

  // Cada exercício pode ter um descanso diferente (principal ou auxiliar).
  const [restSeconds, setRestSeconds] = useState(prescription.restSeconds)
  const startTimer = (seconds = restSeconds) => {
    const now = Date.now()
    setRestSeconds(seconds)
    setTimer({ endsAt: now + seconds * 1000, now })
  }
  const remaining = timer ? Math.max(0, Math.ceil((timer.endsAt - timer.now) / 1000)) : restSeconds

  const exerciseById = (id: Id | null) => exercises.find((exercise) => exercise.id === id)
  const slotGroup = (logged: LoggedExercise) =>
    step?.workout.slots.find((slot) => slot.id === logged.slotId)?.muscleGroup ||
    exerciseById(logged.exerciseId)?.muscleGroup ||
    ''

  const totalSets = session.exercises.reduce((sum, logged) => sum + logged.sets.length, 0)
  const progress = sessionProgress(session)

  const toggleSet = (logged: LoggedExercise, index: number) => {
    const completing = !logged.sets[index].completed
    const next = updateLoggedSet(session, logged.slotId, index, { completed: completing })
    onChange(next)
    setProblem(null)
    if (!completing) return
    startTimer(targetFor(prescription, logged.auxiliary).restSeconds)
    const updated = next.exercises.find((item) => item.slotId === logged.slotId)
    if (updated && updated.sets.every((set) => set.completed)) {
      const following = next.exercises.find(
        (item) => item.slotId !== logged.slotId && item.sets.some((set) => !set.completed),
      )
      setExpandedSlot(following?.slotId ?? null)
    }
  }

  const pick = (exercise: Exercise) => {
    if (!picker) return
    if (picker.kind === 'slot') {
      onChange(swapExercise(session, picker.slotId, exercise, allSessions))
      setExpandedSlot(picker.slotId)
    } else {
      const next = addExtraExercise(session, exercise, allSessions)
      onChange(next)
      setExpandedSlot(next.exercises[next.exercises.length - 1].slotId)
    }
    setProblem(null)
    setPicker(null)
  }

  const finish = () => {
    const missing = unresolvedExercises(session)
    if (missing.length > 0) {
      setProblem(
        `Escolha o exercício de ${missing.map((logged) => slotGroup(logged) || 'um exercício').join(', ')} antes de finalizar.`,
      )
      return
    }
    if (progress.done === 0) {
      setProblem('Marque pelo menos uma série ou descarte o treino.')
      return
    }
    onFinish()
  }

  const pickerGroup =
    picker?.kind === 'slot' ? picker.muscleGroup : ''

  return (
    <Screen className="session-screen" contentClassName="session-content">
      <BackLink label="Hoje" onClick={onBack} />

      <div className="workout-breadcrumb" aria-label="Posição no plano">
        {step ? (
          <>
            <span>{step.mesocycle.name}</span>
            <span className="breadcrumb-chevron">›</span>
            <span>{step.block.name}</span>
            <span className="breadcrumb-chevron">›</span>
            <span className="breadcrumb-current">
              {step.isDeload ? 'Deload' : `Semana ${step.weekInBlock}`}
            </span>
          </>
        ) : (
          <span className="breadcrumb-current">Treino</span>
        )}
      </div>

      <header className="session-title">
        <h1>{session.workoutName}</h1>
        <p>
          {plural(session.exercises.length, 'exercício', 'exercícios')} · {plural(totalSets, 'série', 'séries')} · ~
          {estimateMinutes(totalSets, prescription.restSeconds)} min
        </p>
      </header>

      <section className="workout-goal-card" aria-label="Meta por exercício">
        <span className="workout-eyebrow session-goal-eyebrow">META POR EXERCÍCIO</span>
        <div className="session-goal-grid">
          {prescription.reps.map((_, index) => (
            <div key={index}>
              <span>Série {index + 1}</span>
              <strong>{formatRepsRange(repsRange(prescription, index))}</strong>
              <small>reps · RIR {prescription.reserveReps[index]}</small>
            </div>
          ))}
        </div>
        {prescription.auxiliary && session.exercises.some((logged) => logged.auxiliary) && (
          <p className="session-goal-auxiliary">
            Auxiliares: {describeReps(prescription.auxiliary, '/')} reps · RIR{' '}
            {prescription.auxiliary.reserveReps.join('/')} · {prescription.auxiliary.restSeconds} s
          </p>
        )}
      </section>

      <section className="rest-timer-sticky" aria-label="Cronômetro de descanso">
        <div className="workout-rest-timer">
          <div className="rest-timer-readout">
            <span className="workout-eyebrow">
              {timer === null ? `DESCANSO · ${restSeconds} s` : 'DESCANSO'}
            </span>
            <strong aria-live="off" className={timer && !running ? 'timer-done' : ''}>
              {formatClock(remaining)}
            </strong>
          </div>
          {running ? (
            <button type="button" className="timer-toggle-button" onClick={() => setTimer(null)}>
              Parar
            </button>
          ) : (
            <button type="button" className="timer-toggle-button" onClick={() => startTimer()}>
              <Icon src={restIcon} tone="muted" />
              {timer ? 'Reiniciar' : 'Iniciar'}
            </button>
          )}
        </div>
      </section>

      <section className="workout-exercises">
        <h2>Exercícios</h2>
        <div className="workout-exercise-list">
          {session.exercises.map((logged, position) => {
            const exercise = exerciseById(logged.exerciseId)
            const group = slotGroup(logged)
            const expanded = expandedSlot === logged.slotId
            const done = logged.sets.filter((set) => set.completed).length
            const last = exercise ? previousPerformance(allSessions, exercise.id) : null
            const isExtra = logged.slotId.startsWith('extra')
            const target = targetFor(prescription, logged.auxiliary)

            return (
              <article
                key={logged.slotId}
                className={`workout-exercise-card${expanded ? ' expanded' : ''}`}
              >
                <div className="exercise-card-header session-card-header">
                  <button
                    type="button"
                    className="session-card-toggle"
                    aria-expanded={expanded}
                    onClick={() => setExpandedSlot(expanded ? null : logged.slotId)}
                  >
                    <span className="exercise-index">{String(position + 1).padStart(2, '0')}</span>
                    <span className="exercise-card-copy">
                      <strong>{exercise?.name ?? 'Escolher exercício'}</strong>
                      <small>
                        {group || 'Extra'}
                        {logged.auxiliary ? ' · auxiliar' : ''} · {done}/{logged.sets.length} séries
                        {done === logged.sets.length && logged.sets.length > 0 ? ' ✓' : ''}
                      </small>
                    </span>
                    <Icon src={expanded ? chevronUp : chevronDown} tone="accent" className="exercise-chevron" />
                  </button>
                  <button
                    type="button"
                    className="swap-button"
                    aria-label={`Trocar exercício ${exercise?.name ?? group}`}
                    onClick={() => setPicker({ kind: 'slot', slotId: logged.slotId, muscleGroup: group })}
                  >
                    ⇄
                  </button>
                </div>

                {expanded && (
                  <div className="exercise-sets">
                    {!exercise && (
                      <button
                        type="button"
                        className="secondary-action"
                        onClick={() => setPicker({ kind: 'slot', slotId: logged.slotId, muscleGroup: group })}
                      >
                        Escolher exercício
                      </button>
                    )}
                    {last && (
                      <p className="last-time">Última vez: {describePerformance(last, exercise?.weightUnit)}</p>
                    )}
                    {logged.sets.map((set, index) => (
                      <div key={index} className="session-set">
                        <div className={`exercise-set-row${set.completed ? ' completed' : ''}`}>
                          <span className="exercise-set-index">
                            {position + 1}.{index + 1}
                          </span>
                          <Stepper
                            label={`Repetições da série ${index + 1}`}
                            value={set.reps}
                            unit="reps"
                            step={1}
                            max={99}
                            onChange={(reps) => onChange(updateLoggedSet(session, logged.slotId, index, { reps }))}
                          />
                          <Stepper
                            label={`Carga da série ${index + 1}`}
                            value={set.weight}
                            unit={exercise?.weightUnit ?? 'kg'}
                            step={1}
                            max={999}
                            onChange={(weight) =>
                              onChange(setWeightFrom(session, logged.slotId, index, weight))
                            }
                          />
                          <button
                            type="button"
                            className="set-complete-button"
                            aria-pressed={set.completed}
                            aria-label={`${set.completed ? 'Desmarcar' : 'Concluir'} série ${index + 1}`}
                            onClick={() => toggleSet(logged, index)}
                          >
                            <Icon src={checkIcon} tone="accent" />
                          </button>
                        </div>
                        <small className="set-target">
                          meta {formatRepsRange(repsRange(target, index))} · RIR{' '}
                          {target.reserveReps[Math.min(index, target.reserveReps.length - 1)]}
                        </small>
                      </div>
                    ))}
                    <div className="exercise-tools">
                      <button type="button" onClick={() => onChange(addLoggedSet(session, logged.slotId))}>
                        + Série
                      </button>
                      <button
                        type="button"
                        aria-label={`Remover última série de ${exercise?.name || group || 'exercício'}`}
                        disabled={logged.sets.length <= 1}
                        onClick={() => onChange(removeLoggedSet(session, logged.slotId))}
                      >
                        − Série
                      </button>
                      {isExtra && (
                        <button
                          type="button"
                          className="danger"
                          onClick={() => onChange(removeLoggedExercise(session, logged.slotId))}
                        >
                          Remover exercício
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </article>
            )
          })}
        </div>

        <button type="button" className="secondary-action" onClick={() => setPicker({ kind: 'extra' })}>
          + Adicionar exercício
        </button>
      </section>

      {problem && (
        <p className="storage-message" role="alert">
          {problem}
        </p>
      )}

      <button type="button" className="primary-action" onClick={finish}>
        Finalizar treino · {progress.done}/{progress.total} séries
      </button>
      <button type="button" className="link-action danger discard-link" onClick={onDiscard}>
        Descartar treino
      </button>

      {picker && (
        <ExercisePicker
          muscleGroup={pickerGroup}
          exercises={exercises}
          selectedId={
            picker.kind === 'slot'
              ? (session.exercises.find((logged) => logged.slotId === picker.slotId)?.exerciseId ?? null)
              : null
          }
          onPick={pick}
          onCreate={onCreateExercise}
          onClose={() => setPicker(null)}
        />
      )}
    </Screen>
  )
}
