import type { WorkoutSession } from '../domain'

/** "2026-03-07" no fuso local (o treino conta no dia em que o usuário terminou). */
export function dayKey(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

/** Treinos concluídos agrupados por dia, em ordem de horário. */
export function sessionsByDay(sessions: WorkoutSession[]): Map<string, WorkoutSession[]> {
  const days = new Map<string, WorkoutSession[]>()
  const done = sessions
    .filter((session) => session.status === 'completed' && session.finishedAt)
    .sort((a, b) => (a.finishedAt ?? '').localeCompare(b.finishedAt ?? ''))
  for (const session of done) {
    const key = dayKey(new Date(session.finishedAt as string))
    days.set(key, [...(days.get(key) ?? []), session])
  }
  return days
}

/** Semanas (domingo a sábado) de um mês; `null` preenche os dias de fora. `month` é 0-11. */
export function monthGrid(year: number, month: number): (number | null)[][] {
  const first = new Date(year, month, 1).getDay()
  const total = new Date(year, month + 1, 0).getDate()
  const cells: (number | null)[] = [
    ...Array<null>(first).fill(null),
    ...Array.from({ length: total }, (_, index) => index + 1),
  ]
  while (cells.length % 7 !== 0) cells.push(null)
  const weeks: (number | null)[][] = []
  for (let index = 0; index < cells.length; index += 7) weeks.push(cells.slice(index, index + 7))
  return weeks
}
