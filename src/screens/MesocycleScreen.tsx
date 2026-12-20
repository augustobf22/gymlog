import checkIcon from '../assets/figma/check.svg'
import infoIcon from '../assets/figma/info.svg'
import pencilIcon from '../assets/figma/pencil.svg'
import plusIcon from '../assets/figma/plus.svg'
import { blockWeekCount, type Mesocycle } from '../domain'
import { plural } from '../lib/format'
import { BackLink, Screen } from '../components/Screen'
import { SortableList } from '../components/SortableList'

export function MesocycleScreen({
  cycleName,
  mesocycle,
  onBack,
  onRename,
  onAddBlock,
  onOpenBlock,
  onDeleteBlock,
  onMoveBlock,
}: {
  cycleName: string
  mesocycle: Mesocycle
  onBack: () => void
  onRename: (name: string) => void
  onAddBlock: () => void
  onOpenBlock: (id: string) => void
  onDeleteBlock: (id: string) => void
  onMoveBlock: (from: number, to: number) => void
}) {
  return (
    <Screen>
      <BackLink label={`Ciclo ${cycleName}`} onClick={onBack} />

      <section className="cycle-header-block">
        <div className="cycle-label">MESOCICLO · EDIÇÃO</div>
        <div className="cycle-name-row">
          <input
            aria-label="Nome do mesociclo"
            className="cycle-name-input bigger"
            value={mesocycle.name}
            placeholder="Nome do mesociclo"
            onChange={(event) => onRename(event.target.value)}
          />
          <img className="name-pencil" src={pencilIcon} alt="" aria-hidden="true" />
        </div>
      </section>

      <p className="cycle-description">
        Cada bloco tem um template de treinos que se repete nas semanas de trabalho. Só reps,
        reps em reserva e descanso mudam de uma semana para outra.
      </p>

      <section className="mesocycle-section">
        <h2>Blocos</h2>

        {mesocycle.blocks.length === 0 ? (
          <div className="empty-card">
            <div className="empty-card-header">
              <img src={infoIcon} alt="" aria-hidden="true" />
              <span>NENHUM BLOCO ENCONTRADO</span>
            </div>
            <p>Adicione um bloco a este mesociclo.</p>
          </div>
        ) : (
          <SortableList
            className="mesocycle-list-preview card-list"
            items={mesocycle.blocks}
            onMove={onMoveBlock}
            itemClassName={() => 'sortable-item'}
            render={(block, index, handle) => (
              <article className="mini-card">
                {handle}
                <button
                  type="button"
                  className="mini-card-open"
                  onClick={() => onOpenBlock(block.id)}
                  aria-label={`Abrir bloco ${block.name}`}
                >
                  <span className="mini-card-badge">{String(index + 1).padStart(2, '0')}</span>
                  <span className="mini-card-copy">
                    <strong>{block.name}</strong>
                    <span>
                      {plural(blockWeekCount(block), 'semana', 'semanas')} ·{' '}
                      {block.workouts.length}x/semana{block.deload ? ' + deload' : ''}
                    </span>
                  </span>
                  <span className="saved-cycle-arrow" aria-hidden="true">
                    ›
                  </span>
                </button>
                <div className="mesocycle-card-actions">
                  <button type="button" onClick={() => onOpenBlock(block.id)}>
                    Editar
                  </button>
                  <button
                    type="button"
                    className="delete-action"
                    onClick={() => onDeleteBlock(block.id)}
                  >
                    Excluir
                  </button>
                </div>
              </article>
            )}
          />
        )}

        <button type="button" className="secondary-action" onClick={onAddBlock}>
          <img src={plusIcon} alt="" aria-hidden="true" />
          <span>Adicionar bloco</span>
        </button>
      </section>

      <button type="button" className="primary-action" onClick={onBack}>
        <img src={checkIcon} alt="" aria-hidden="true" />
        <span>Salvar mesociclo</span>
      </button>
      <p className="save-helper">As alterações são salvas neste dispositivo assim que você faz.</p>
    </Screen>
  )
}
