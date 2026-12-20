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
