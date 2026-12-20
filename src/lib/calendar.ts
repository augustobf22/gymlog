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

/** Chave do domingo da semana (fuso local) a que a data pertence. */
export function weekKey(date: Date): string {
  const sunday = new Date(date.getFullYear(), date.getMonth(), date.getDate() - date.getDay())
  return dayKey(sunday)
}

/**
 * Semanas seguidas com pelo menos `goal` treinos concluídos, e quantos já foram feitos na
 * semana atual. A semana atual só entra na conta quando já bateu a meta; se ainda não bateu,
 * a sequência é contada a partir da semana passada (a semana ainda está em andamento).
 */
export function weekStreak(
  sessions: WorkoutSession[],
  goal: number,
  nowMs: number,
): { streak: number; thisWeek: number } {
  const counts = new Map<string, number>()
  for (const [key, list] of sessionsByDay(sessions)) {
    const [year, month, day] = key.split('-').map(Number)
    const week = weekKey(new Date(year, month - 1, day))
    counts.set(week, (counts.get(week) ?? 0) + list.length)
  }

  const now = new Date(nowMs)
  const thisWeek = counts.get(weekKey(now)) ?? 0
  const target = Math.max(goal, 1)
  let cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay())
  if (thisWeek < target) cursor = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() - 7)

  let streak = 0
  while ((counts.get(dayKey(cursor)) ?? 0) >= target) {
    streak += 1
    cursor = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() - 7)
  }
  return { streak, thisWeek }
}
