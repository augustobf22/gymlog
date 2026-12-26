import { Icon } from '../components/Icon'
import { useState } from 'react'
import checkIcon from '../assets/figma/check.svg'
import layersIcon from '../assets/figma/layers.svg'
import pencilIcon from '../assets/figma/pencil.svg'
import {
  blockWeekCount,
  blockWorkoutTotal,
  describeReps,
  MAX_WORKOUTS_PER_WEEK,
  moveItem,
  replaceAt,
  resizeWeeks,
  resizeWorkouts,
  type Block,
  type Mesocycle,
  type TrainingCycle,
} from '../domain'
import { plural } from '../lib/format'
import { NumericField } from '../components/NumericField'
import { PrescriptionFields } from '../components/PrescriptionFields'
import { BackLink, Screen } from '../components/Screen'
import { PageHeader } from '../components/PageHeader'
import { SortableList } from '../components/SortableList'

const MAX_WORK_WEEKS = 12

export function BlockScreen({
  cycle,
  mesocycle,
  block,
  onBack,
  onChange,
  onOpenWorkout,
  onOpenDeload,
}: {
  cycle: TrainingCycle
  mesocycle: Mesocycle
  block: Block
  onBack: () => void
  onChange: (block: Block) => void
  onOpenWorkout: (workoutId: string) => void
  onOpenDeload: () => void
}) {
  const [expandedWeek, setExpandedWeek] = useState<number | null>(null)

  const duration = blockWeekCount(block)
  const deloadWorkouts = cycle.deload?.workouts.length ?? 0
  const total = blockWorkoutTotal(block, cycle)

  const setDuration = (weeks: number) => {
    const workWeeks = weeks - (block.deload ? 1 : 0)
    if (workWeeks < 1 || workWeeks > MAX_WORK_WEEKS) return
    onChange({ ...block, weeks: resizeWeeks(block.weeks, workWeeks) })
    setExpandedWeek((current) => (current !== null && current >= workWeeks ? null : current))
  }

  const setFrequency = (count: number) => {
    const removed = block.workouts.slice(count)
    const losesSlots = removed.some((workout) => workout.slots.length > 0)
    if (
      losesSlots &&
      !window.confirm('Reduzir os treinos da semana remove treinos que já têm vagas. Continuar?')
    ) {
      return
    }
    onChange({ ...block, workouts: resizeWorkouts(block.workouts, count) })
  }

  const subtitle =
    `${plural(block.weeks.length, 'semana', 'semanas')} × ${plural(block.workouts.length, 'treino', 'treinos')}` +
    (block.deload ? ` + deload (${plural(deloadWorkouts, 'treino', 'treinos')})` : '')

  return (
    <Screen>
      <BackLink label={mesocycle.name || 'Mesociclo'} onClick={onBack} />

      <PageHeader eyebrow={(mesocycle.name || 'Mesociclo').toUpperCase()} title="Editar bloco" />

      <label className="text-field">
        <span className="stepper-field-label">Nome do bloco</span>
        <span className="text-field-box">
          <input
            aria-label="Nome do bloco"
            value={block.name}
            placeholder="Nome do bloco"
            onChange={(event) => onChange({ ...block, name: event.target.value })}
          />
          <Icon src={pencilIcon} tone="accent" className="name-pencil" />
        </span>
      </label>

      <div className="info-block">
        <h3>Informações</h3>

        <div className="info-banner" role="status">
          <strong>{plural(total, 'treino', 'treinos')} no total</strong>
          <span>{subtitle}</span>
        </div>

        <div className="field-grid">
          <NumericField
            label="Duração"
            value={duration}
            unit="semanas"
            min={block.deload ? 2 : 1}
            max={MAX_WORK_WEEKS + (block.deload ? 1 : 0)}
            stepperOnly
            onChange={setDuration}
          />
          <NumericField
            label="Frequência"
            value={block.workouts.length}
            unit="treinos por semana"
            min={1}
            max={MAX_WORKOUTS_PER_WEEK}
            stepperOnly
            onChange={setFrequency}
          />
        </div>

        <label className="same-weeks-toggle block-deload-toggle">
          <input
            type="checkbox"
            checked={block.deload}
            onChange={(event) => onChange({ ...block, deload: event.target.checked })}
          />
          <span>Terminar o bloco com deload</span>
        </label>
      </div>

      <section className="mesocycle-section">
        <h2>Treinos da semana</h2>
        <p className="section-hint">
          Definidos uma vez e repetidos em todas as semanas de trabalho do bloco.
        </p>
        <SortableList
          className="mesocycle-list-preview card-list"
          items={block.workouts}
          onMove={(from, to) => onChange({ ...block, workouts: moveItem(block.workouts, from, to) })}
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
        <h2>Progressão</h2>
        <p className="section-hint">
          Edite as metas das semanas de trabalho. Os valores seguem a ordem das séries.
        </p>

        <div className="progression-table">
          <div className="progression-head" aria-hidden="true">
            <span>Semana</span>
            <span>Reps por série</span>
            <span>Reps em reserva por série</span>
            <span>Descanso</span>
          </div>

          {block.weeks.map((week, index) => {
            const expanded = expandedWeek === index
            return (
              <div className={`progression-row${expanded ? ' expanded' : ''}`} key={index}>
                <button
                  type="button"
                  className="progression-summary"
                  aria-expanded={expanded}
                  aria-label={`Editar semana ${index + 1}`}
                  onClick={() => setExpandedWeek(expanded ? null : index)}
                >
                  <strong>Semana {index + 1}</strong>
                  <span className="progression-cell">{describeReps(week, '|')
                      .split('|')
                      .map((range, position) => (
                        <span className="progression-range" key={position}>
                          {range}
                        </span>
                      ))}</span>
                  <span className="progression-cell">{week.reserveReps.join(' / ')}</span>
                  <span className="progression-cell">{week.restSeconds} s</span>
                </button>
                {expanded && (
                  <div className="progression-editor">
                    <PrescriptionFields
                      prescription={week}
                      labelPrefix={`Semana ${index + 1}`}
                      onChange={(next) =>
                        onChange({ ...block, weeks: replaceAt(block.weeks, index, next) })
                      }
                    />
                    <label className="same-weeks-toggle">
                      <input
                        type="checkbox"
                        checked={week.auxiliary !== undefined}
                        onChange={(event) => {
                          const { auxiliary: _auxiliary, ...main } = week
                          void _auxiliary
                          const next = event.target.checked ? { ...main, auxiliary: main } : main
                          onChange({ ...block, weeks: replaceAt(block.weeks, index, next) })
                        }}
                      />
                      <span>Meta própria para exercícios auxiliares</span>
                    </label>
                    {week.auxiliary && (
                      <>
                        <p className="section-hint">Auxiliares</p>
                        <PrescriptionFields
                          prescription={week.auxiliary}
                          labelPrefix={`Semana ${index + 1}, auxiliares`}
                          onChange={(auxiliary) =>
                            onChange({
                              ...block,
                              weeks: replaceAt(block.weeks, index, { ...week, auxiliary }),
                            })
                          }
                        />
                      </>
                    )}
                    {index > 0 && (
                      <button
                        type="button"
                        className="link-action"
                        onClick={() =>
                          onChange({
                            ...block,
                            weeks: replaceAt(block.weeks, index, {
                              ...block.weeks[index - 1],
                              reps: [...block.weeks[index - 1].reps],
                              reserveReps: [...block.weeks[index - 1].reserveReps],
                              repsMax: block.weeks[index - 1].repsMax
                                ? [...block.weeks[index - 1].repsMax!]
                                : undefined,
                            }),
                          })
                        }
                      >
                        Copiar da semana {index}
                      </button>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>

        {block.deload && (
          <button type="button" className="deload-card" onClick={onOpenDeload}>
            <span className="deload-card-icon">
              <Icon src={layersIcon} tone="accent" />
            </span>
            <span className="deload-card-copy">
              <small>SEMANA {duration}</small>
              <strong>Deload</strong>
              <span>
                {cycle.deload
                  ? 'Usa o template de deload do ciclo'
                  : 'Template de deload ainda não criado. Toque para criar'}
              </span>
            </span>
            <span className="saved-cycle-arrow" aria-hidden="true">
              ›
            </span>
          </button>
        )}
      </section>

      <button type="button" className="primary-action" onClick={onBack}>
        <Icon src={checkIcon} tone="on-accent" />
        <span>Salvar bloco</span>
      </button>
      <p className="save-helper">
        {block.name || 'O bloco'} é salvo em {mesocycle.name || 'este mesociclo'} a cada alteração.
      </p>
    </Screen>
  )
}
