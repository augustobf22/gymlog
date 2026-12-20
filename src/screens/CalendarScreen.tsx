import { useState } from 'react'
import type { Exercise, WorkoutSession } from '../domain'
import { dayKey, monthGrid, sessionsByDay } from '../lib/calendar'
import { plural } from '../lib/format'
import { BackLink, Screen } from '../components/Screen'

const WEEKDAYS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']
const MONTHS = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
]

/** Calendário mensal com os dias treinados; tocar num dia mostra o que foi feito. */
export function CalendarScreen({
  sessions,
  exercises,
  nowMs,
  onBack,
}: {
  sessions: WorkoutSession[]
  exercises: Exercise[]
  nowMs: number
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

  const exerciseName = (id: string | null) =>
    exercises.find((exercise) => exercise.id === id)?.name ?? 'Exercício removido'
  const chosen = selected ? (byDay.get(selected) ?? []) : []

  return (
    <Screen contentClassName="home-content">
      <BackLink label="Hoje" onClick={onBack} />

      <header className="calendar-head">
        <button type="button" aria-label="Mês anterior" onClick={() => move(-1)}>
          ‹
        </button>
        <div>
          <h1>
            {MONTHS[view.month]} {view.year}
          </h1>
          <p>{monthTotal === 0 ? 'Nenhum treino' : plural(monthTotal, 'treino', 'treinos')}</p>
        </div>
        <button type="button" aria-label="Próximo mês" onClick={() => move(1)}>
          ›
        </button>
      </header>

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
              {count > 0 && <i aria-hidden="true" />}
            </button>
          )
        })}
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
                  <h2>{session.workoutName}</h2>
                  <p>
                    {plural(sets, 'série', 'séries')}
                    {minutes !== null && minutes < 600 ? ` · ${minutes} min` : ''}
                    {volume > 0 ? ` · ${Math.round(volume).toLocaleString('pt-BR')} kg de volume` : ''}
                  </p>
                  <ul>
                    {session.exercises.map((logged) => (
                      <li key={logged.slotId}>
                        <span>{exerciseName(logged.exerciseId)}</span>
                        <small>
                          {logged.sets.map((set) => `${set.weight}×${set.reps}`).join(' · ')}
                        </small>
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
