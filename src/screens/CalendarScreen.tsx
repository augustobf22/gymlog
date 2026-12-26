import { useState } from 'react'
import type { Exercise, TrainingCycle, WorkoutSession } from '../domain'
import { dayKey, monthGrid, sessionsByDay, weekStreak } from '../lib/calendar'
import { plural } from '../lib/format'
import { BackLink, Screen } from '../components/Screen'
import { PageHeader } from '../components/PageHeader'

const PALETTE = ['var(--cat-1)', 'var(--cat-2)', 'var(--cat-3)', 'var(--accent)', 'var(--text-2)']

type Phase = { name: string; color: string; goal: number }

/** Cor, nome e meta semanal (treinos por semana) do mesociclo em que a sessão aconteceu. */
function phaseOf(cycles: TrainingCycle[], session: WorkoutSession): Phase {
  const cycle = cycles.find((item) => item.id === session.cycleId)
  const index = cycle?.mesocycles.findIndex((item) => item.id === session.position.mesocycleId) ?? -1
  const mesocycle = index >= 0 ? cycle?.mesocycles[index] : undefined
  const block = mesocycle?.blocks.find((item) => item.id === session.position.blockId)
  const goal =
    session.position.week.kind === 'deload'
      ? (cycle?.deload?.workouts.length ?? 1)
      : (block?.workouts.length ?? 1)
  return {
    name: mesocycle?.name ?? 'Treino',
    color: PALETTE[(index >= 0 ? index : 0) % PALETTE.length],
    goal,
  }
}

const WEEKDAYS = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB']
const MONTHS = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
]

/** Calendário mensal com os dias treinados; tocar num dia mostra o que foi feito. */
export function CalendarScreen({
  cycles,
  sessions,
  exercises,
  nowMs,
  onOpenExercise,
  onBack,
}: {
  cycles: TrainingCycle[]
  sessions: WorkoutSession[]
  exercises: Exercise[]
  nowMs: number
  onOpenExercise: (exerciseId: string) => void
  onBack: () => void
}) {
  const [view, setView] = useState(() => {
    const today = new Date(nowMs)
    return { year: today.getFullYear(), month: today.getMonth() }
  })
  const [selected, setSelected] = useState<string | null>(() => dayKey(new Date(nowMs)))

  const byDay = sessionsByDay(sessions)
  const weeks = monthGrid(view.year, view.month)
  const todayKey = dayKey(new Date(nowMs))
  const keyFor = (day: number) => dayKey(new Date(view.year, view.month, day))

  const monthPrefix = `${view.year}-${String(view.month + 1).padStart(2, '0')}-`
  const monthDays = [...byDay.entries()].filter(([key]) => key.startsWith(monthPrefix))
  const monthTotal = monthDays.reduce((sum, [, list]) => sum + list.length, 0)

  const move = (delta: number) => {
    const next = new Date(view.year, view.month + delta, 1)
    setView({ year: next.getFullYear(), month: next.getMonth() })
    setSelected(null)
  }

  const latest = [...byDay.values()].flat().sort((a, b) => (b.finishedAt ?? '').localeCompare(a.finishedAt ?? ''))[0]
  const goal = latest ? phaseOf(cycles, latest).goal : 1
  const { streak, thisWeek } = weekStreak(sessions, goal, nowMs)

  const legend = new Map<string, string>()
  for (const [, list] of monthDays) for (const session of list) {
    const phase = phaseOf(cycles, session)
    legend.set(phase.name, phase.color)
  }

  const exerciseName = (id: string | null) =>
    exercises.find((exercise) => exercise.id === id)?.name ?? 'Exercício removido'
  const exerciseUnit = (id: string | null) =>
    exercises.find((exercise) => exercise.id === id)?.weightUnit ?? 'kg'
  const chosen = selected ? (byDay.get(selected) ?? []) : []

  return (
    <Screen contentClassName="home-content">
      <BackLink label="Hoje" onClick={onBack} />

      <PageHeader eyebrow="HISTÓRICO DE TREINOS" title="Calendário" />

      <div className="calendar-head">
        <div>
          <h2>
            {MONTHS[view.month]} de {view.year}
          </h2>
          <p>{monthTotal === 0 ? 'Nenhum treino' : plural(monthTotal, 'treino', 'treinos')}</p>
        </div>
        <div className="calendar-arrows">
          <button type="button" aria-label="Mês anterior" onClick={() => move(-1)}>
            ‹
          </button>
          <button type="button" aria-label="Próximo mês" onClick={() => move(1)}>
            ›
          </button>
        </div>
      </div>

      <div className="calendar-stats">
        <div>
          <strong>{thisWeek}/{goal}</strong>
          <small>treinos nesta semana</small>
        </div>
        <div>
          <strong>{streak}</strong>
          <small>{streak === 1 ? 'semana seguida' : 'semanas seguidas'} na meta</small>
        </div>
      </div>

      <div className="calendar-card">
      <div className="calendar-grid" role="grid" aria-label="Calendário de treinos">
        {WEEKDAYS.map((label, index) => (
          <span key={index} className="calendar-weekday" aria-hidden="true">
            {label}
          </span>
        ))}
        {weeks.flat().map((day, index) => {
          if (day === null) return <span key={index} />
          const key = keyFor(day)
          const count = byDay.get(key)?.length ?? 0
          return (
            <button
              key={index}
              type="button"
              className={`calendar-day${count > 0 ? ' trained' : ''}${key === todayKey ? ' today' : ''}${key === selected ? ' selected' : ''}`}
              aria-label={`${day} de ${MONTHS[view.month]}${count > 0 ? `, ${plural(count, 'treino', 'treinos')}` : ''}`}
              aria-pressed={key === selected}
              onClick={() => setSelected(key)}
            >
              {day}
              {count > 0 && (
                <span className="dots" aria-hidden="true">
                  {(byDay.get(key) ?? []).slice(0, 3).map((session) => (
                    <i key={session.id} style={{ ['--dot' as string]: phaseOf(cycles, session).color }} />
                  ))}
                </span>
              )}
            </button>
          )
        })}
      </div>

      {legend.size > 0 && (
        <ul className="calendar-legend" aria-label="Legenda das cores">
          {[...legend].map(([name, color]) => (
            <li key={name}>
              <i style={{ background: color }} aria-hidden="true" />
              {name}
            </li>
          ))}
        </ul>
      )}
      </div>

      {selected && (
        <section className="calendar-detail" aria-live="polite">
          {chosen.length === 0 ? (
            <p className="home-last">Sem treino neste dia.</p>
          ) : (
            chosen.map((session) => {
              const sets = session.exercises.reduce((sum, logged) => sum + logged.sets.length, 0)
              const volume = session.exercises.reduce(
                (sum, logged) => sum + logged.sets.reduce((acc, set) => acc + set.reps * set.weight, 0),
                0,
              )
              const minutes =
                session.finishedAt
                  ? Math.max(1, Math.round((Date.parse(session.finishedAt) - Date.parse(session.startedAt)) / 60000))
                  : null
              return (
                <article key={session.id} className="calendar-session">
                  <span className="eyebrow">
                    {new Date(session.finishedAt ?? nowMs)
                      .toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })
                      .replace('-feira', '')
                      .toUpperCase()}
                  </span>
                  <h2>{session.workoutName}</h2>
                  <p>
                    {phaseOf(cycles, session).name} · {plural(sets, 'série', 'séries')}
                    {minutes !== null && minutes < 600 ? ` · ${minutes} min` : ''}
                    {volume > 0 ? ` · ${Math.round(volume).toLocaleString('pt-BR')} kg de volume` : ''}
                  </p>
                  <ul>
                    {session.exercises.map((logged) => (
                      <li key={logged.slotId}>
                        <button
                          type="button"
                          className="exercise-link"
                          disabled={!logged.exerciseId}
                          onClick={() => logged.exerciseId && onOpenExercise(logged.exerciseId)}
                          aria-label={`Ver evolução de ${exerciseName(logged.exerciseId)}`}
                        >
                          <span>{exerciseName(logged.exerciseId)} ›</span>
                          <small>
                            {logged.sets
                              .map((set) => `${set.reps} × ${set.weight} ${exerciseUnit(logged.exerciseId)}`)
                              .join(' · ')}
                          </small>
                        </button>
                      </li>
                    ))}
                  </ul>
                </article>
              )
            })
          )}
        </section>
      )}
    </Screen>
  )
}
