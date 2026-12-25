import { Icon } from '../components/Icon'
import checkIcon from '../assets/figma/check.svg'
import layersIcon from '../assets/figma/layers.svg'
import { plural } from '../lib/format'
import { moveItem, type DeloadTemplate } from '../domain'
import { PrescriptionFields } from '../components/PrescriptionFields'
import { BackLink, Screen } from '../components/Screen'
import { SortableList } from '../components/SortableList'

export function DeloadScreen({
  cycleName,
  deload,
  backLabel,
  onBack,
  onCreate,
  onChange,
  onOpenWorkout,
}: {
  cycleName: string
  deload: DeloadTemplate | null
  backLabel: string
  onBack: () => void
  onCreate: () => void
  onChange: (deload: DeloadTemplate) => void
  onOpenWorkout: (workoutId: string) => void
}) {
  return (
    <Screen>
      <BackLink label={backLabel} onClick={onBack} />

      <section className="cycle-header-block">
        <div className="cycle-label">CICLO {cycleName} · TEMPLATE DE DELOAD</div>
        <div className="cycle-name-row deload-title-row">
          <h1>Deload · compartilhado por todas as fases</h1>
        </div>
      </section>

      <div className="notice">
        <Icon src={layersIcon} tone="accent" />
        <span>Alterações aqui valem para todos os blocos.</span>
      </div>

      {deload === null ? (
        <section className="mesocycle-section">
          <div className="empty-card">
            <p>
              Este ciclo ainda não tem template de deload. Ele cria 2 treinos full body, com uma
              vaga por grupo muscular, que você pode ajustar depois.
            </p>
          </div>
          <button type="button" className="primary-action" onClick={onCreate}>
            Criar template de deload
          </button>
        </section>
      ) : (
        <>
          <section className="mesocycle-section">
            <h2>Treinos</h2>
            <p className="section-hint">
              {plural(deload.workouts.length, 'treino full body', 'treinos full body')} por semana.
            </p>
            <SortableList
              className="mesocycle-list-preview card-list"
              items={deload.workouts}
              onMove={(from, to) => onChange({ ...deload, workouts: moveItem(deload.workouts, from, to) })}
              itemClassName={() => 'sortable-item'}
              render={(workout, index, handle) => (
                <article className="mini-card">
                  {handle}
                  <button
                    type="button"
                    className="mini-card-open"
                    onClick={() => onOpenWorkout(workout.id)}
                    aria-label={`Abrir ${workout.name}`}
                  >
                    <span className="mini-card-badge">{String(index + 1).padStart(2, '0')}</span>
                    <span className="mini-card-copy">
                      <strong>{workout.name || `Treino ${index + 1}`}</strong>
                      <span>{plural(workout.slots.length, 'vaga', 'vagas')}</span>
                    </span>
                    <span className="saved-cycle-arrow" aria-hidden="true">
                      ›
                    </span>
                  </button>
                </article>
              )}
            />
          </section>

          <section className="mesocycle-section">
            <h2>Prescrição do deload</h2>
            <PrescriptionFields
              prescription={deload.prescription}
              labelPrefix="Deload"
              onChange={(prescription) => onChange({ ...deload, prescription })}
            />
          </section>

          <button type="button" className="primary-action" onClick={onBack}>
            <Icon src={checkIcon} tone="on-accent" />
            <span>Salvar template</span>
          </button>
        </>
      )}
    </Screen>
  )
}
