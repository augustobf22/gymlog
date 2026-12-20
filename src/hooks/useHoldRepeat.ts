import { useCallback, useEffect, useRef } from 'react'

/**
 * Botão que repete a ação enquanto está pressionado, acelerando com o tempo.
 * Um toque rápido executa uma vez; teclado (Enter/Espaço) também.
 */
export function useHoldRepeat(action: () => void) {
  const actionRef = useRef(action)
  useEffect(() => {
    actionRef.current = action
  })
  const timer = useRef<number | undefined>(undefined)

  const stop = useCallback(() => {
    window.clearTimeout(timer.current)
    timer.current = undefined
  }, [])
  useEffect(() => stop, [stop])

  const start = useCallback(() => {
    stop()
    const began = Date.now()
    const tick = () => {
      actionRef.current()
      const held = Date.now() - began
      timer.current = window.setTimeout(tick, held > 2500 ? 45 : held > 1200 ? 80 : 150)
    }
    actionRef.current()
    timer.current = window.setTimeout(tick, 450)
  }, [stop])

  return {
    onPointerDown: (event: React.PointerEvent) => {
      if (event.button !== 0) return
      start()
    },
    onPointerUp: stop,
    onPointerLeave: stop,
    onPointerCancel: stop,
    onContextMenu: (event: React.SyntheticEvent) => event.preventDefault(),
    // detail 0 = ativado pelo teclado; cliques do mouse/toque já foram tratados no pointerdown
    onClick: (event: React.MouseEvent) => {
      if (event.detail === 0) actionRef.current()
    },
  }
}
