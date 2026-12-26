import { Icon } from '../components/Icon'
import { useState } from 'react'
import checkIcon from '../assets/figma/check.svg'
import pencilIcon from '../assets/figma/pencil.svg'
import plusIcon from '../assets/figma/plus.svg'
import {
  DEFAULT_DELOAD_MUSCLE_GROUPS,
  createSlot,
  moveItem,
  removeAt,
  replaceAt,
  type Exercise,
  type NewExercise,
  type Slot,
  type Workout,
} from '../domain'
import { NumericField } from '../components/NumericField'
import { ExercisePicker } from '../components/ExercisePicker'
import { SortableList } from '../components/SortableList'
import { BackLink, Screen } from '../components/Screen'

const MAX_SLOT_SETS = 10

/**
 * Edita um treino do template: nome e vagas por grupo muscular.
 * Vaga "livre": o exercício é escolhido na hora do treino. Vaga "fixa": é sempre o mesmo.
 * Serve tanto para os treinos de um bloco quanto para os do deload.
 */
export function WorkoutEditorScreen({
  workout,
  exercises,
  backLabel,
  eyebrow,
  onBack,
  onChange,
  onCreateExercise,
  onDuplicate,
  defaultSets,
  auxiliarySets,
}: {
  workout: Workout
  exercises: Exercise[]
  backLabel: string
  eyebrow: string
  onBack: () => void
  onChange: (workout: Workout) => void
  onCreateExercise: (input: NewExercise) => Exercise
  /** Quando presente, mostra o botão "Duplicar treino". */
  onDuplicate?: () => void
  /** Séries que a prescrição do bloco dá a cada vaga (as vagas podem mudar o número). */
  defaultSets: number
  /** Séries da meta auxiliar. Ausente = o treino não usa auxiliares (deload). */
  auxiliarySets?: number
}) {
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [pickerSlotId, setPickerSlotId] = useState<string | null>(null)

  const exerciseById = (id: string | null) =>
    id ? exercises.find((exercise) => exercise.id === id) : undefined

  const updateSlot = (slotId: string, update: Partial<Slot>) => {
    onChange({
      ...workout,
      slots: workout.slots.map((slot) => (slot.id === slotId ? { ...slot, ...update } : slot)),
    })
  }

  const addSlot = () => {
    const slot = createSlot('')
    onChange({ ...workout, slots: [...workout.slots, slot] })
    setExpandedId(slot.id)
  }

  const baseSets = (slot: Slot) => (slot.auxiliary && auxiliarySets) || defaultSets

  const setSlotSets = (slot: Slot, value: number) => {
    const next = Math.min(Math.max(value, 1), MAX_SLOT_SETS)
    // igual ao padrão = sem override, para a vaga acompanhar o bloco
    updateSlot(slot.id, { sets: next === baseSets(slot) ? null : next })
  }

  const setMode = (slot: Slot, mode: Slot['mode']) => {
    updateSlot(slot.id, { mode })
    if (mode === 'fixed' && !slot.exerciseId) setPickerSlotId(slot.id)
  }

  const pickerSlot = workout.slots.find((slot) => slot.id === pickerSlotId)
  const knownGroups = Array.from(
    new Set([
      ...DEFAULT_DELOAD_MUSCLE_GROUPS,
      ...exercises.map((exercise) => exercise.muscleGroup),
    ]),
  )

  return (
    <Screen>
      <BackLink label={backLabel} onClick={onBack} />

      <section className="cycle-header-block">
        <div className="cycle-label">{eyebrow}</div>
        <div className="cycle-name-row">
          <input
            aria-label="Nome do treino"
            className="cycle-name-input bigger"
            value={workout.name}
            placeholder="Nome do treino"
            onChange={(event) => onChange({ ...workout, name: event.target.value })}
          />
          <Icon src={pencilIcon} tone="accent" className="name-pencil" />
        </div>
      </section>

      <p className="cycle-description">
        Uma vaga por grupo muscular. Deixe-a livre ou fixe um exercício.
      </p>

      <label className="same-weeks-toggle">
        <input
          type="checkbox"
          checked={workout.repsTarget !== undefined}
          onChange={(event) => {
            const { repsTarget: _repsTarget, ...rest } = workout
            void _repsTarget
            onChange(event.target.checked ? { ...rest, repsTarget: { min: 15, max: 20 } } : rest)
          }}
        />
        <span>Faixa de reps própria deste treino</span>
      </label>
      {workout.repsTarget && (
        <div className="field-grid">
          <NumericField
            label="Mínimo"
            value={workout.repsTarget.min}
            unit="reps"
            min={1}
            max={30}
            onChange={(min) =>
              onChange({
                ...workout,
                repsTarget: { min, max: Math.max(min, workout.repsTarget!.max) },
              })
            }
          />
          <NumericField
            label="Máximo"
            value={workout.repsTarget.max}
            unit="reps"
            min={workout.repsTarget.min}
            max={30}
            onChange={(max) =>
              onChange({ ...workout, repsTarget: { ...workout.repsTarget!, max } })
            }
          />
        </div>
      )}

      <section className="mesocycle-section">
        <h2>Vagas por grupo muscular</h2>

        {workout.slots.length === 0 && (
          <div className="empty-card">
            <p>Nenhuma vaga ainda. Adicione a primeira.</p>
          </div>
        )}

        <SortableList
          as="ul"
          className="slot-list"
          items={workout.slots}
          onMove={(from, to) => onChange({ ...workout, slots: moveItem(workout.slots, from, to) })}
          itemClassName={(slot) => `slot-row${expandedId === slot.id ? ' expanded' : ''}`}
          render={(slot, index, handle) => {
            const expanded = expandedId === slot.id
            const exercise = exerciseById(slot.exerciseId)
            return (
              <>
                <div className="slot-summary">
                  {handle}
                  <button
                    type="button"
                    className="slot-open"
                    aria-expanded={expanded}
                    aria-label={`Editar vaga ${slot.muscleGroup || index + 1}`}
                    onClick={() => setExpandedId(expanded ? null : slot.id)}
                  >
                    <span className="slot-copy">
                      <strong>{slot.muscleGroup || 'Novo grupo'}</strong>
                      {slot.auxiliary && <small>Auxiliar</small>}
                      {slot.mode === 'fixed' && exercise && <small>{exercise.name}</small>}
                    </span>
                    <span className={`slot-badge ${slot.mode}`}>
                      {slot.mode === 'fixed' ? 'Fixo' : 'Livre'}
                    </span>
                    <Icon src={pencilIcon} tone="accent" className="slot-pencil" />
                  </button>
                </div>

                {expanded && (
                  <div className="slot-editor">
                    <label className="slot-field">
                      <span>Grupo muscular</span>
                      <input
                        type="text"
                        list="muscle-groups"
                        value={slot.muscleGroup}
                        placeholder="Ex.: Costas"
                        onChange={(event) => updateSlot(slot.id, { muscleGroup: event.target.value })}
                      />
                    </label>

                    <div className="segmented" role="group" aria-label="Tipo da vaga">
                      <button
                        type="button"
                        aria-pressed={slot.mode === 'free'}
                        onClick={() => setMode(slot, 'free')}
                      >
                        Livre
                      </button>
                      <button
                        type="button"
                        aria-pressed={slot.mode === 'fixed'}
                        onClick={() => setMode(slot, 'fixed')}
                      >
                        Fixo
                      </button>
                    </div>

                    {slot.mode === 'free' ? (
                      <p className="slot-hint">
                        Você escolhe o exercício na hora do treino.
                        {exercise && <> Última escolha: <strong>{exercise.name}</strong>.</>}
                      </p>
                    ) : (
                      <button
                        type="button"
                        className="slot-exercise-button"
                        onClick={() => setPickerSlotId(slot.id)}
                      >
                        {exercise ? exercise.name : 'Escolher exercício'}
                        <span aria-hidden="true">›</span>
                      </button>
                    )}

                    {auxiliarySets !== undefined && (
                      <div className="segmented" role="group" aria-label="Papel do exercício">
                        <button
                          type="button"
                          aria-pressed={!slot.auxiliary}
                          onClick={() => updateSlot(slot.id, { auxiliary: false })}
                        >
                          Principal
                        </button>
                        <button
                          type="button"
                          aria-pressed={Boolean(slot.auxiliary)}
                          onClick={() => updateSlot(slot.id, { auxiliary: true })}
                        >
                          Auxiliar
                        </button>
                      </div>
                    )}

                    <div className="slot-sets-field">
                      <span>Séries neste treino</span>
                      <div className="slot-sets-stepper">
                        <button
                          type="button"
                          className="stepper-inline"
                          aria-label={`Diminuir séries (${slot.muscleGroup || index + 1})`}
                          disabled={(slot.sets ?? baseSets(slot)) <= 1}
                          onClick={() => setSlotSets(slot, (slot.sets ?? baseSets(slot)) - 1)}
                        >
                          −
                        </button>
                        <strong aria-label="Séries da vaga">{slot.sets ?? baseSets(slot)}</strong>
                        <button
                          type="button"
                          className="stepper-inline"
                          aria-label={`Aumentar séries (${slot.muscleGroup || index + 1})`}
                          disabled={(slot.sets ?? baseSets(slot)) >= MAX_SLOT_SETS}
                          onClick={() => setSlotSets(slot, (slot.sets ?? baseSets(slot)) + 1)}
                        >
                          +
                        </button>
                      </div>
                      <small>
                        {slot.sets == null || slot.sets === baseSets(slot)
                          ? `Padrão do bloco (${baseSets(slot)})`
                          : `Padrão do bloco: ${baseSets(slot)}`}
                      </small>
                      {slot.sets != null && slot.sets !== baseSets(slot) && (
                        <button
                          type="button"
                          className="link-action"
                          onClick={() => updateSlot(slot.id, { sets: null })}
                        >
                          Voltar ao padrão
                        </button>
                      )}
                    </div>

                    <div className="slot-actions">
                      <button
                        type="button"
                        aria-label="Mover vaga para cima"
                        disabled={index === 0}
                        onClick={() =>
                          onChange({ ...workout, slots: moveItem(workout.slots, index, index - 1) })
                        }
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        aria-label="Mover vaga para baixo"
                        disabled={index === workout.slots.length - 1}
                        onClick={() =>
                          onChange({ ...workout, slots: moveItem(workout.slots, index, index + 1) })
                        }
                      >
                        ↓
                      </button>
                      <button
                        type="button"
                        className="delete-action"
                        onClick={() => {
                          onChange({ ...workout, slots: removeAt(workout.slots, index) })
                          setExpandedId(null)
                        }}
                      >
                        Remover vaga
                      </button>
                    </div>
                  </div>
                )}
              </>
            )
          }}
        />

        <datalist id="muscle-groups">
          {knownGroups.map((group) => (
            <option value={group} key={group} />
          ))}
        </datalist>

        <button type="button" className="secondary-action" onClick={addSlot}>
          <Icon src={plusIcon} tone="accent" />
          <span>Adicionar vaga</span>
        </button>
      </section>

      <button type="button" className="primary-action" onClick={onBack}>
        <Icon src={checkIcon} tone="on-accent" />
        <span>Salvar treino</span>
      </button>

      {onDuplicate && (
        <button type="button" className="secondary-action" onClick={onDuplicate}>
          <span>Duplicar treino</span>
        </button>
      )}

      {pickerSlot && (
        <ExercisePicker
          muscleGroup={pickerSlot.muscleGroup}
          exercises={exercises}
          selectedId={pickerSlot.exerciseId}
          onClose={() => setPickerSlotId(null)}
          onCreate={onCreateExercise}
          onPick={(exercise) => {
            onChange({
              ...workout,
              slots: replaceAt(
                workout.slots,
                workout.slots.findIndex((slot) => slot.id === pickerSlot.id),
                {
                  ...pickerSlot,
                  exerciseId: exercise.id,
                  muscleGroup: pickerSlot.muscleGroup || exercise.muscleGroup,
                },
              ),
            })
            setPickerSlotId(null)
          }}
        />
      )}
    </Screen>
  )
}
