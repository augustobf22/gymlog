import { useCallback, useRef, useState } from 'react'
import { loadAppData, saveAppData, syncOpenSessions, type AppData } from '../domain'

/**
 * Dados do app em memória + persistência no `localStorage`.
 * Toda alteração passa por `commit`, que atualiza a tela e grava na hora:
 * não existe "rascunho" que se perde se o usuário esquecer de salvar.
 */
export function useAppData() {
  const [initial] = useState(() => {
    const result = loadAppData(window.localStorage)
    const warnings = result.report?.warnings ?? []
    return {
      // Treino iniciado antes de uma mudança no plano passa a usar a meta atual.
      data: syncOpenSessions(result.data),
      message:
        result.message ??
        (warnings.length > 0 ? `Dados antigos convertidos. ${warnings.join(' ')}` : null),
    }
  })
  const [data, setData] = useState<AppData>(initial.data)
  const [message, setMessage] = useState<string | null>(initial.message)
  const latest = useRef<AppData>(initial.data)

  const commit = useCallback(
    (update: (current: AppData) => AppData, successMessage: string | null = null) => {
      const next = update(latest.current)
      latest.current = next
      setData(next)
      const result = saveAppData(window.localStorage, next)
      setMessage(result.ok ? successMessage : result.message)
    },
    [],
  )

  /** Dados mais recentes, mesmo dentro de um handler que rodou antes do próximo render. */
  const getData = useCallback(() => latest.current, [])

  return { data, message, commit, getData }
}
