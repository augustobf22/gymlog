import checkIcon from '../assets/figma/check.svg'
import infoIcon from '../assets/figma/info.svg'
import layersIcon from '../assets/figma/layers.svg'
import pencilIcon from '../assets/figma/pencil.svg'
import plusIcon from '../assets/figma/plus.svg'
import { cycleWeekCount, mesocycleWeekCount, type TrainingCycle } from '../domain'
import { plural } from '../lib/format'
import { BackLink, Screen } from '../components/Screen'
import { SortableList } from '../components/SortableList'

export function CycleScreen({
  cycle,
  message,
  onBack,
  onRename,
  onAddMesocycle,
  onOpenMesocycle,
  onDeleteMesocycle,
  onMoveMesocycle,
  onOpenDeload,
  onDone,
  issues,
  hasActiveRun,
  onStartRun,
  onOpenHome,
}: {
  cycle: TrainingCycle
  message: string | null
  onBack: () => void
  onRename: (name: string) => void
  onAddMesocycle: () => void
  onOpenMesocycle: (id: string) => void
  onDeleteMesocycle: (id: string) => void
  onMoveMesocycle: (from: number, to: number) => void
  onOpenDeload: () => void
  onDone: () => void
  /** Problemas que impedem executar o plano. */
  issues: string[]
  hasActiveRun: boolean
  onStartRun: () => void
  onOpenHome: () => void
}) {
  const totalWeeks = cycleWeekCount(cycle)
  const deloadWorkouts = cycle.deload?.workouts.length ?? 0

  return (
    <Screen>
      <BackLink label="Meus ciclos" onClick={onBack} />

      <section className="cycle-header-block">
        <div className="cycle-label">CICLO · EDIÇÃO</div>
        <div className="cycle-name-row">
          <input
            aria-label="Nome do ciclo"
            className="cycle-name-input bigger"
            value={cycle.name}
            onChange={(event) => onRename(event.target.value)}
          />
          <img className="name-pencil" src={pencilIcon} alt="" aria-hidden="true" />
        </div>
      </section>

      <p className="cycle-description">
        Cada bloco tem semanas de trabalho e, se quiser, uma de deload, com um único template de
        deload para todo o ciclo.
      </p>

      <div className="cycle-summary">
        <div className="summary-item">
          <img src={layersIcon} alt="" aria-hidden="true" />
          <span>{plural(cycle.mesocycles.length, 'mesociclo', 'mesociclos')}</span>
        </div>
        <div className="summary-divider" aria-hidden="true" />
        <span className="summary-total">{plural(totalWeeks, 'semana', 'semanas')} no total</span>
      </div>

      <section className="mesocycle-section">
        <h2>Mesociclos</h2>

        {cycle.mesocycles.length === 0 ? (
          <div className="empty-card">
            <div className="empty-card-header">
              <img src={infoIcon} alt="" aria-hidden="true" />
              <span>NENHUM MESOCICLO ENCONTRADO</span>
            </div>
            <p>Adicione um mesociclo ao seu ciclo de treinos.</p>
          </div>
        ) : (
          <SortableList
            className="mesocycle-list-preview card-list"
            items={cycle.mesocycles}
            onMove={onMoveMesocycle}
            itemClassName={() => 'sortable-item'}
            render={(mesocycle, index, handle) => (
              <article className="mini-card">
                {handle}
                <button
                  type="button"
                  className="mini-card-open"
                  onClick={() => onOpenMesocycle(mesocycle.id)}
                  aria-label={`Abrir mesociclo ${mesocycle.name}`}
                >
                  <span className="mini-card-badge">{String(index + 1).padStart(2, '0')}</span>
                  <span className="mini-card-copy">
                    <strong>{mesocycle.name}</strong>
                    <span>
                      {plural(mesocycle.blocks.length, 'bloco', 'blocos')} ·{' '}
                      {plural(mesocycleWeekCount(mesocycle), 'semana', 'semanas')}
                    </span>
                  </span>
                  <span className="saved-cycle-arrow" aria-hidden="true">
                    ›
                  </span>
                </button>
                <div className="mesocycle-card-actions">
                  <button type="button" onClick={() => onOpenMesocycle(mesocycle.id)}>
                    Editar
                  </button>
                  <button
                    type="button"
                    className="delete-action"
                    onClick={() => onDeleteMesocycle(mesocycle.id)}
                  >
                    Excluir
                  </button>
                </div>
              </article>
            )}
          />
        )}

        <button type="button" className="secondary-action" onClick={onAddMesocycle}>
          <img src={plusIcon} alt="" aria-hidden="true" />
          <span>Adicionar mesociclo</span>
        </button>
      </section>

      <button type="button" className="deload-card" onClick={onOpenDeload}>
        <span className="deload-card-icon">
          <img src={layersIcon} alt="" aria-hidden="true" />
        </span>
        <span className="deload-card-copy">
          <strong>Template de deload</strong>
          <span>
            {cycle.deload
              ? `${plural(deloadWorkouts, 'treino', 'treinos')} · full body`
              : 'Ainda não configurado'}
          </span>
        </span>
        <span className="saved-cycle-arrow" aria-hidden="true">
          ›
        </span>
      </button>

      {issues.length > 0 && (
        <p className="storage-message" role="status">
          Antes de iniciar: {issues[0]}
        </p>
      )}
      {hasActiveRun ? (
        <button type="button" className="primary-action" onClick={onOpenHome}>
          <span>Ver em Hoje</span>
        </button>
      ) : (
        <button
          type="button"
          className="primary-action"
          disabled={issues.length > 0 || cycle.mesocycles.length === 0}
          onClick={onStartRun}
        >
          <span>Iniciar ciclo</span>
        </button>
      )}

      <button type="button" className="secondary-action" onClick={onDone}>
        <img src={checkIcon} alt="" aria-hidden="true" />
        <span>Salvar ciclo</span>
      </button>
      {message && (
        <p className="storage-message" role="status">
          {message}
        </p>
      )}
    </Screen>
  )
}
