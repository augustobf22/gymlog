import { useEffect, useRef } from 'react'

/**
 * Fecha um painel com o voltar do Android ou com Esc.
 * Usa CloseWatcher onde existe; nos demais navegadores, só o Esc.
 */
export function useCloseRequest(onClose: () => void) {
  const latest = useRef(onClose)
  useEffect(() => {
    latest.current = onClose
  })

  useEffect(() => {
    const Watcher = (
      window as {
        CloseWatcher?: new () => { onclose: (() => void) | null; destroy: () => void }
      }
    ).CloseWatcher
    if (Watcher) {
      const watcher = new Watcher()
      watcher.onclose = () => latest.current()
      return () => watcher.destroy()
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') latest.current()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])
}
