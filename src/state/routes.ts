/** Telas do app. Cada uma só guarda ids: os dados vêm sempre do estado atual. */
export type Route =
  | { name: 'home' }
  | { name: 'checklist' }
  | { name: 'calendar' }
  | { name: 'exercises' }
  | { name: 'backup' }
  | { name: 'exercise'; exerciseId: string; from: 'calendar' | 'exercises' }
  | { name: 'session'; sessionId: string }
  | { name: 'start' }
  | { name: 'cycle-form' }
  | { name: 'cycle'; cycleId: string }
  | { name: 'mesocycle'; cycleId: string; mesocycleId: string }
  | { name: 'block'; cycleId: string; mesocycleId: string; blockId: string }
  | { name: 'workout'; cycleId: string; mesocycleId: string; blockId: string; workoutId: string }
  | { name: 'deload'; cycleId: string; fromBlock?: { mesocycleId: string; blockId: string } }
  | { name: 'deload-workout'; cycleId: string; workoutId: string }

/* ---------- Histórico de navegação (botão voltar do Android) ---------- */

const ID_KEYS = ['cycleId', 'mesocycleId', 'blockId', 'workoutId', 'exerciseId', 'sessionId'] as const

/** Mesma tela, ignorando detalhes como de onde se veio. */
export function sameScreen(a: Route, b: Route): boolean {
  const left = a as Partial<Record<(typeof ID_KEYS)[number], string>>
  const right = b as Partial<Record<(typeof ID_KEYS)[number], string>>
  return a.name === b.name && ID_KEYS.every((key) => left[key] === right[key])
}

export type Move =
  | { type: 'push'; trail: Route[] }
  | { type: 'replace'; trail: Route[] }
  | { type: 'back'; delta: number; trail: Route[] }

/**
 * Decide como o histórico muda para ir a `next`. `trail` é o caminho até a tela atual.
 * Ir para uma tela que já está no caminho volta até ela, em vez de empilhar de novo.
 */
export function planMove(trail: Route[], next: Route, replace = false): Move {
  const index = replace ? trail.length - 1 : trail.findIndex((item) => sameScreen(item, next))
  if (index < 0) return { type: 'push', trail: [...trail, next] }
  const target = [...trail.slice(0, index), next]
  const delta = index - (trail.length - 1)
  return delta < 0 ? { type: 'back', delta, trail: target } : { type: 'replace', trail: target }
}
