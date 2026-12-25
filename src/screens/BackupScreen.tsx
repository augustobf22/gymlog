import { useRef, useState } from 'react'
import { createBackup, parseBackup, type AppData, type BackupSummary } from '../domain'
import { relativeDay } from '../lib/format'
import { BackLink, Screen } from '../components/Screen'
import { PageHeader } from '../components/PageHeader'

const LAST_BACKUP_KEY = 'gymlog:lastBackupAt'

function readLastBackup(): string | null {
  try {
    return window.localStorage.getItem(LAST_BACKUP_KEY)
  } catch {
    return null
  }
}

/** Exportar e importar todos os dados do app como um arquivo. */
export function BackupScreen({
  data,
  nowMs,
  onImport,
  onBack,
}: {
  data: AppData
  nowMs: number
  /** Substitui todos os dados do app pelos do backup. */
  onImport: (data: AppData) => void
  onBack: () => void
}) {
  const fileInput = useRef<HTMLInputElement>(null)
  const [lastBackup, setLastBackup] = useState(readLastBackup)
  const [pending, setPending] = useState<{ data: AppData; summary: BackupSummary } | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  const completed = data.sessions.filter((session) => session.status === 'completed').length

  const buildBackup = () => {
    const now = new Date()
    const text = createBackup(data, now.toISOString())
    const name = `gymlog-backup-${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}.json`
    return { now, text, name }
  }

  const markExported = (now: Date, done: string) => {
    const iso = now.toISOString()
    try {
      window.localStorage.setItem(LAST_BACKUP_KEY, iso)
    } catch {
      // sem armazenamento: só não mostramos "último backup"
    }
    setLastBackup(iso)
    setMessage(done)
  }

  const failure = (error: unknown) =>
    setMessage(
      `Não consegui exportar o arquivo (${error instanceof Error ? error.name : 'erro desconhecido'}). Tente "Compartilhar" ou "Copiar texto".`,
    )

  /** Baixa o arquivo. O link precisa estar na página e a URL viver um pouco, senão o celular cancela. */
  const downloadData = () => {
    const { now, text, name } = buildBackup()
    try {
      const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
      const link = document.createElement('a')
      link.href = url
      link.download = name
      link.rel = 'noopener'
      link.style.display = 'none'
      document.body.appendChild(link)
      link.click()
      window.setTimeout(() => {
        link.remove()
        URL.revokeObjectURL(url)
      }, 10_000)
      markExported(now, `Backup baixado (${name}). Procure na pasta Downloads.`)
    } catch (error) {
      failure(error)
    }
  }

  /** Abre a folha de compartilhar do celular (Drive, WhatsApp, e-mail...). Sem suporte, baixa. */
  const shareData = async () => {
    const { now, text, name } = buildBackup()
    // text/plain é aceito para compartilhar em mais aparelhos que application/json
    const file = new File([text], name, { type: 'text/plain' })
    if (!navigator.canShare?.({ files: [file] })) {
      downloadData()
      return
    }
    try {
      await navigator.share({ files: [file], title: 'Backup do GymLog' })
      markExported(now, 'Backup compartilhado.')
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return // usuário cancelou
      failure(error)
    }
  }

  /** Último recurso: copia o conteúdo para colar numa nota ou mensagem. */
  const copyData = async () => {
    const { now, text } = buildBackup()
    try {
      await navigator.clipboard.writeText(text)
      markExported(now, 'Texto do backup copiado. Cole em uma nota ou mensagem para guardar.')
    } catch (error) {
      failure(error)
    }
  }

  const chooseFile = async (file: File | undefined) => {
    if (!file) return
    const result = parseBackup(await file.text())
    if (!result.ok) {
      setPending(null)
      setMessage(result.message)
      return
    }
    setMessage(null)
    setPending({ data: result.data, summary: result.summary })
  }

  return (
    <Screen contentClassName="home-content">
      <BackLink label="Hoje" onClick={onBack} />
      <PageHeader
        eyebrow="SEUS DADOS"
        title="Backup"
        subtitle="Seus dados ficam só neste aparelho. Guarde uma cópia de vez em quando."
      />

      <section className="backup-card">
        <h2>Exportar</h2>
        <p>
          {data.cycles.length} {data.cycles.length === 1 ? 'ciclo' : 'ciclos'} · {completed}{' '}
          {completed === 1 ? 'treino concluído' : 'treinos concluídos'}
        </p>
        <p className="backup-last">
          {lastBackup ? `Último backup: ${relativeDay(lastBackup, nowMs)}` : 'Nenhum backup feito ainda.'}
        </p>
        <button type="button" className="primary-action" onClick={downloadData}>
          Baixar backup
        </button>
        <button type="button" className="secondary-action" onClick={() => void shareData()}>
          Compartilhar
        </button>
        <button type="button" className="link-action" onClick={() => void copyData()}>
          Copiar texto do backup
        </button>
      </section>

      <section className="backup-card">
        <h2>Importar</h2>
        <p>Restaura um arquivo exportado antes. Isso substitui tudo que está no app agora.</p>
        <input
          ref={fileInput}
          type="file"
          accept=".json,application/json,text/plain"
          hidden
          onChange={(event) => {
            void chooseFile(event.target.files?.[0])
            event.target.value = ''
          }}
        />
        <button type="button" className="secondary-action" onClick={() => fileInput.current?.click()}>
          Escolher arquivo
        </button>

        {pending && (
          <div className="backup-preview" role="alert">
            <strong>Backup encontrado</strong>
            <p>
              {pending.summary.exportedAt
                ? `Exportado em ${new Date(pending.summary.exportedAt).toLocaleDateString('pt-BR')} · `
                : ''}
              {pending.summary.cycles} {pending.summary.cycles === 1 ? 'ciclo' : 'ciclos'} ·{' '}
              {pending.summary.completedSessions}{' '}
              {pending.summary.completedSessions === 1 ? 'treino concluído' : 'treinos concluídos'}
            </p>
            <p className="backup-warning">Os dados atuais serão substituídos (uma cópia de segurança fica guardada).</p>
            <div className="backup-actions">
              <button type="button" className="primary-action" onClick={() => onImport(pending.data)}>
                Substituir
              </button>
              <button type="button" className="secondary-action" onClick={() => setPending(null)}>
                Cancelar
              </button>
            </div>
          </div>
        )}
      </section>

      {message && (
        <p className="storage-message" role="status">
          {message}
        </p>
      )}
    </Screen>
  )
}
