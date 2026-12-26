import { useCallback, useEffect, useRef, useState } from 'react'
import { planMove, type Route } from './routes'

/* Cada entrada do histórico do navegador guarda o caminho até a tela, então o voltar
   do Android leva à tela anterior (e só sai do app na primeira). */

const readTrail = (): Route[] | null => {
  const trail = (window.history.state as { trail?: Route[] } | null)?.trail
  return trail && trail.length > 0 ? trail : null
}

export function useRoute(initial: () => Route) {
  const [route, setRoute] = useState<Route>(() => readTrail()?.at(-1) ?? initial())
  const first = useRef(route)
  // Destino de uma volta em andamento (history.go é assíncrono).
  const pending = useRef<Route[] | null>(null)

  useEffect(() => {
    if (!readTrail()) window.history.replaceState({ trail: [first.current] }, '')
    const onPopState = () => {
      if (pending.current) {
        window.history.replaceState({ trail: pending.current }, '')
        pending.current = null
      }
      const trail = readTrail()
      if (trail) setRoute(trail[trail.length - 1])
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  const navigate = useCallback((next: Route, options?: { replace?: boolean }) => {
    const move = planMove(readTrail() ?? [first.current], next, options?.replace)
    if (move.type === 'back') {
      pending.current = move.trail
      window.history.go(move.delta)
      return
    }
    if (move.type === 'push') window.history.pushState({ trail: move.trail }, '')
    else window.history.replaceState({ trail: move.trail }, '')
    setRoute(next)
  }, [])

  return [route, navigate] as const
}
