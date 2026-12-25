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

  const exportData = async () => {
    const now = new Date()
    const text = createBackup(data, now.toISOString())
    const name = `gymlog-backup-${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}.json`
    const file = new File([text], name, { type: 'application/json' })

    try {
      if (navigator.canShare?.({ files: [file] })) {
        // No celular abre a folha de compartilhar (Salvar em Arquivos, WhatsApp, e-mail...).
        await navigator.share({ files: [file], title: 'Backup do GymLog' })
      } else {
        const url = URL.createObjectURL(file)
        const link = document.createElement('a')
        link.href = url
        link.download = name
        link.click()
        URL.revokeObjectURL(url)
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return // usuário cancelou
      setMessage('Não consegui exportar o arquivo. Tente de novo.')
      return
    }

    const iso = now.toISOString()
    try {
      window.localStorage.setItem(LAST_BACKUP_KEY, iso)
    } catch {
      // sem armazenamento: só não mostramos "último backup"
    }
    setLastBackup(iso)
    setMessage('Backup exportado.')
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
        <button type="button" className="primary-action" onClick={exportData}>
          Exportar backup
        </button>
      </section>

      <section className="backup-card">
        <h2>Importar</h2>
        <p>Restaura um arquivo exportado antes. Isso substitui tudo que está no app agora.</p>
        <input
          ref={fileInput}
          type="file"
          accept="application/json,.json"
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
