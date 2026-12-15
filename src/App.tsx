import { useEffect, useMemo, useState } from 'react'
import './App.css'

import menuIcon from './assets/figma/menu.svg'
import activityIcon from './assets/figma/activity.svg'
import arrowLeftIcon from './assets/figma/arrow-left.svg'
import layersIcon from './assets/figma/layers.svg'
import infoIcon from './assets/figma/info.svg'
import plusIcon from './assets/figma/plus.svg'
import checkIcon from './assets/figma/check.svg'
import workoutRestIcon from './assets/figma/workout-rest.svg'
import workoutChevronUp from './assets/figma/workout-chevron-up.svg'
import workoutChevronDown from './assets/figma/workout-chevron-down.svg'
import workoutCheckIcon from './assets/figma/workout-check.svg'

const STORAGE_KEY = 'gymlog:cycles'
const LEGACY_STORAGE_KEY = 'gymlog:cycle'

type WorkoutTemplate = {
  reps: number[]
  reserveReps: number[]
  restSeconds: number
  exercises?: WorkoutExercise[]
  trainingExercises?: WorkoutExercise[][]
  trainingNames?: string[]
}

type WorkoutSet = {
  reps: number
  weight: number
  completed: boolean
}

type WorkoutExercise = {
  id: string
  name: string
  detail: string
  weightUnit: string
  sets: WorkoutSet[]
}

type Mesocycle = {
  id: string
  name: string
  duration: number
  weeklyFrequency: number
  sameWeeks: boolean
  weeklyTemplates: WorkoutTemplate[]
}

type TrainingCycle = {
  id: string
  name: string
  mesocycles: Mesocycle[]
}

const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), max)

const createDefaultTemplate = (): WorkoutTemplate => ({
  reps: [12, 10, 10],
  reserveReps: [2, 1, 0],
  restSeconds: 90,
})

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isNumberArray(value: unknown): value is number[] {
  return Array.isArray(value) && value.every((item) => Number.isFinite(item))
}

function isWorkoutTemplate(value: unknown): value is WorkoutTemplate {
  return (
    isRecord(value) &&
    isNumberArray(value.reps) &&
    isNumberArray(value.reserveReps) &&
    Number.isFinite(value.restSeconds) &&
    (value.exercises === undefined ||
      (Array.isArray(value.exercises) && value.exercises.every(isWorkoutExercise))) &&
    (value.trainingExercises === undefined ||
      (Array.isArray(value.trainingExercises) &&
        value.trainingExercises.every(
          (exercises) => Array.isArray(exercises) && exercises.every(isWorkoutExercise),
        ))) &&
    (value.trainingNames === undefined ||
      (Array.isArray(value.trainingNames) && value.trainingNames.every((name) => typeof name === 'string')))
  )
}

function isWorkoutExercise(value: unknown): value is WorkoutExercise {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.name === 'string' &&
    typeof value.detail === 'string' &&
    typeof value.weightUnit === 'string' &&
    Array.isArray(value.sets) &&
    value.sets.every(
      (set) =>
        isRecord(set) &&
        Number.isFinite(set.reps) &&
        Number.isFinite(set.weight) &&
        typeof set.completed === 'boolean',
    )
  )
}

function isMesocycle(value: unknown): value is Mesocycle {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.name === 'string' &&
    Number.isInteger(value.duration) &&
    Number.isInteger(value.weeklyFrequency) &&
    typeof value.sameWeeks === 'boolean' &&
    Array.isArray(value.weeklyTemplates) &&
    value.weeklyTemplates.length === value.duration &&
    value.weeklyTemplates.every(isWorkoutTemplate)
  )
}

function isCycleData(value: unknown): value is Omit<TrainingCycle, 'id'> {
  return (
    isRecord(value) &&
    typeof value.name === 'string' &&
    Array.isArray(value.mesocycles) &&
    value.mesocycles.every(isMesocycle)
  )
}

function isTrainingCycle(value: unknown): value is TrainingCycle {
  return isRecord(value) && typeof value.id === 'string' && isCycleData(value)
}

function readStoredCycles(): { cycles: TrainingCycle[]; message: string | null } {
  try {
    const storedValue = window.localStorage.getItem(STORAGE_KEY)
    if (storedValue) {
      const parsedValue: unknown = JSON.parse(storedValue)
      if (!Array.isArray(parsedValue) || !parsedValue.every(isTrainingCycle)) {
        return {
          cycles: [],
          message: 'Os dados salvos dos ciclos estão inválidos. Crie um novo ciclo para continuar.',
        }
      }

      return { cycles: parsedValue, message: null }
    }

    const legacyValue = window.localStorage.getItem(LEGACY_STORAGE_KEY)
    if (!legacyValue) return { cycles: [], message: null }

    const parsedLegacyValue: unknown = JSON.parse(legacyValue)
    if (!isCycleData(parsedLegacyValue)) {
      return {
        cycles: [],
        message: 'Os dados salvos do ciclo estão inválidos. Crie um novo ciclo para continuar.',
      }
    }

    return {
      cycles: [{ ...parsedLegacyValue, id: 'legacy-cycle' }],
      message: null,
    }
  } catch (error) {
    const detail = error instanceof Error ? ` ${error.message}` : ''
    return {
      cycles: [],
      message: `Não foi possível carregar os ciclos salvos neste dispositivo.${detail}`,
    }
  }
}

function TopNav() {
  return (
    <div className="top-nav">
      <button type="button" className="icon-button menu-button" aria-label="Abrir menu">
        <img src={menuIcon} alt="" aria-hidden="true" />
      </button>
      <span className="brand">GymLog</span>
      <button type="button" className="icon-button accent" aria-label="Atividade">
        <img src={activityIcon} alt="" aria-hidden="true" />
      </button>
    </div>
  )
}

function InitialCreateCycleScreen({
  cycles,
  onCreate,
  onOpenCycle,
  message,
}: {
  cycles: TrainingCycle[]
  onCreate: () => void
  onOpenCycle: (id: string) => void
  message: string | null
}) {
  return (
    <div className="app-shell">
      <div className="cycle-screen cycle-empty-screen">
        <header className="header-block">
          <TopNav />
        </header>

        <main className="content-block start-empty-state">
          <section className="saved-cycles-section">
            <h2>Meus ciclos</h2>
            {cycles.length > 0 && (
              <div className="saved-cycles-list">
                {cycles.map((cycle) => {
                  const totalWeeks = cycle.mesocycles.reduce(
                    (total, mesocycle) => total + mesocycle.duration,
                    0,
                  )
                  return (
                    <button
                      type="button"
                      className="saved-cycle-card"
                      key={cycle.id}
                      onClick={() => onOpenCycle(cycle.id)}
                    >
                      <span className="mini-card-badge">
                        {String(cycle.mesocycles.length).padStart(2, '0')}
                      </span>
                      <span className="saved-cycle-copy">
                        <strong>{cycle.name}</strong>
                        <small>
                          {cycle.mesocycles.length}{' '}
                          {cycle.mesocycles.length === 1 ? 'mesociclo' : 'mesociclos'} ·{' '}
                          {totalWeeks} {totalWeeks === 1 ? 'semana' : 'semanas'}
                        </small>
                      </span>
                      <span className="saved-cycle-arrow" aria-hidden="true">&gt;</span>
                    </button>
                  )
                })}
              </div>
            )}
          </section>

          <div className="start-screen">
            <button type="button" className="create-cycle-button" onClick={onCreate} aria-label="Criar ciclo">
              <span className="create-cycle-icon">
                <img src={plusIcon} alt="" aria-hidden="true" />
              </span>
              <span>Criar ciclo</span>
            </button>
          </div>
          {message && <p className="storage-message" role="alert">{message}</p>}
        </main>
      </div>
    </div>
  )
}

function CreateCycleForm({
  value,
  onChange,
  onConfirm,
  onBack,
}: {
  value: string
  onChange: (value: string) => void
  onConfirm: () => void
  onBack: () => void
}) {
  const canConfirm = useMemo(() => value.trim().length > 0, [value])

  return (
    <div className="app-shell">
      <div className="cycle-screen cycle-empty-screen">
        <header className="header-block">
          <TopNav />
        </header>

        <main className="content-block create-transition">
          <button type="button" className="back-link" onClick={onBack} aria-label="Voltar para Meus ciclos">
            <img src={arrowLeftIcon} alt="" aria-hidden="true" />
            <span>Meus ciclos</span>
          </button>
          <div className="create-cycle-screen">
            <div className="create-cycle-form">
              <label htmlFor="cycle-name" className="field-label">
                Nome do ciclo
              </label>

              <div className="input-shell">
                <input
                  id="cycle-name"
                  className="cycle-name-input"
                  type="text"
                  value={value}
                  placeholder="Meu ciclo"
                  onChange={(event) => onChange(event.target.value)}
                  aria-label="Nome do ciclo"
                  autoFocus
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' && canConfirm) onConfirm()
                  }}
                />
                <button
                  type="button"
                  className="confirm-icon-button"
                  aria-label="Confirmar nome do ciclo"
                  onClick={onConfirm}
                  disabled={!canConfirm}
                >
                  <img src={checkIcon} alt="" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  )
}

function CycleScreen({
  cycle,
  isEditing,
  onBack,
  onEditModeChange,
  onNameChange,
  onAddMesocycle,
  onOpenMesocycle,
  onEditMesocycle,
  onDeleteMesocycle,
  onSaveCycle,
  saveMessage,
}: {
  cycle: TrainingCycle
  isEditing: boolean
  onBack: () => void
  onEditModeChange: (editing: boolean) => void
  onNameChange: (name: string) => void
  onAddMesocycle: () => void
  onOpenMesocycle: (id: string, editing: boolean) => void
  onEditMesocycle: (id: string) => void
  onDeleteMesocycle: (id: string) => void
  onSaveCycle: () => void
  saveMessage: string | null
}) {
  const title = cycle.name.trim() || 'MAX'
  const totalWeeks = cycle.mesocycles.reduce((total, mesocycle) => total + mesocycle.duration, 0)

  return (
    <div className="app-shell">
      <div className="cycle-screen cycle-empty-screen">
        <header className="header-block">
          <TopNav />
        </header>

        <div className="screen-indicator" aria-hidden="true">
          <span />
        </div>

        <main className="content-block cycle-empty-content">
          <nav className="workout-breadcrumb" aria-label="Caminho do ciclo">
            <button type="button" onClick={onBack}>Meus ciclos</button>
            <span className="breadcrumb-chevron" aria-hidden="true">›</span>
            <span className="breadcrumb-current">{title}</span>
          </nav>

          <section className="cycle-header-block">
            <div className="cycle-label">
              CICLO · {isEditing ? 'EDIÇÃO' : 'VISUALIZAÇÃO'}
            </div>

            <div className="cycle-name-row">
              {isEditing ? (
                <input
                  aria-label="Nome do ciclo"
                  className="cycle-name-input bigger"
                  value={cycle.name}
                  onChange={(event) => onNameChange(event.target.value)}
                  autoFocus
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') onEditModeChange(false)
                  }}
                />
              ) : (
                <h1>{title}</h1>
              )}

              <button
                type="button"
                className="cycle-edit-mode-button"
                onClick={() => onEditModeChange(!isEditing)}
                aria-label={isEditing ? 'Concluir edição do ciclo' : 'Editar ciclo'}
              >
                {isEditing ? 'Concluir' : 'Editar'}
              </button>
            </div>
          </section>

          <p className="cycle-description">
            Organize seus treinos em fases. Cada semana é um microciclo dentro de um mesociclo.
          </p>

          <div className="cycle-summary">
            <div className="summary-item">
              <img src={layersIcon} alt="" aria-hidden="true" />
              <span>
                {cycle.mesocycles.length === 1
                  ? '1 mesociclo'
                  : `${cycle.mesocycles.length} mesociclos`}
              </span>
            </div>

            <div className="summary-divider" aria-hidden="true" />

            <span className="summary-total">
              {totalWeeks} {totalWeeks === 1 ? 'semana' : 'semanas'} no total
            </span>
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
              <div className="mesocycle-list-preview">
                {cycle.mesocycles.map((mesocycle, index) => (
                  <article className="mini-card" key={mesocycle.id}>
                    <button
                      type="button"
                      className="mini-card-open"
                      onClick={() => onOpenMesocycle(mesocycle.id, isEditing)}
                      aria-label={`Abrir mesociclo ${mesocycle.name}`}
                    >
                      <span className="mini-card-badge">{String(index + 1).padStart(2, '0')}</span>
                      <span className="mini-card-copy">
                        <strong>{mesocycle.name}</strong>
                        <span>
                          {mesocycle.duration} semanas · {mesocycle.weeklyFrequency}x/semana
                        </span>
                      </span>
                      <span className="saved-cycle-arrow" aria-hidden="true">›</span>
                    </button>
                    {isEditing && (
                      <div className="mesocycle-card-actions">
                        <button type="button" onClick={() => onEditMesocycle(mesocycle.id)}>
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
                    )}
                  </article>
                ))}
              </div>
            )}

            {isEditing && (
              <button type="button" className="secondary-action" onClick={onAddMesocycle}>
                <img src={plusIcon} alt="" aria-hidden="true" />
                <span>Adicionar mesociclo</span>
              </button>
            )}
          </section>

          {isEditing && (
            <button
              type="button"
              className="primary-action"
              onClick={() => {
                onSaveCycle()
                onEditModeChange(false)
              }}
            >
              <img src={checkIcon} alt="" aria-hidden="true" />
              <span>Salvar ciclo</span>
            </button>
          )}
          {saveMessage && <p className="storage-message" role="status">{saveMessage}</p>}
        </main>
      </div>
    </div>
  )
}

function EditableNumber({
  label,
  value,
  min,
  max,
  step,
  onChange,
  className,
  disabled,
}: {
  label: string
  value: number
  min: number
  max: number
  step: number
  onChange: (value: number) => void
  className: string
  disabled: boolean
}) {
  return (
    <input
      className={className}
      type="number"
      aria-label={label}
      min={min}
      max={max}
      step={step}
      value={value}
      disabled={disabled}
      onFocus={(event) => event.currentTarget.select()}
      onChange={(event) => {
        if (event.target.value === '') return
        const next = Number(event.target.value)
        if (Number.isFinite(next)) onChange(clamp(next, min, max))
      }}
      onBlur={(event) => {
        const next = Number(event.currentTarget.value)
        if (Number.isFinite(next)) onChange(clamp(next, min, max))
      }}
    />
  )
}

function NumericField({
  label,
  value,
  unit,
  min = 0,
  max = 999,
  step = 1,
  onChange,
  disabled = false,
}: {
  label: string
  value: number
  unit: string
  min?: number
  max?: number
  step?: number
  onChange: (value: number) => void
  disabled?: boolean
}) {
  return (
    <div className="numeric-field">
      <div className="numeric-field-header">
        <span>{label}</span>
      </div>

      <div className="numeric-control" aria-label={`${label} ajustável`}>
        <div className="numeric-value-wrap">
          <EditableNumber
            className="numeric-value-input"
            label={label}
            value={value}
            min={min}
            max={max}
            step={step}
            onChange={onChange}
            disabled={disabled}
          />
          <span className="numeric-unit">{unit}</span>
        </div>

        <div className="stepper" aria-label={`Ajustar ${label}`}>
          <button
            type="button"
            aria-label={`Diminuir ${label}`}
            disabled={disabled}
            onClick={() => onChange(clamp(value - step, min, max))}
          >
            −
          </button>
          <button
            type="button"
            aria-label={`Aumentar ${label}`}
            disabled={disabled}
            onClick={() => onChange(clamp(value + step, min, max))}
          >
            +
          </button>
        </div>
      </div>
    </div>
  )
}

function TemplateCell({
  label,
  value,
  unit,
  onChange,
  disabled = false,
}: {
  label: string
  value: number
  unit: string
  onChange: (value: number) => void
  disabled?: boolean
}) {
  return (
    <div className="template-cell">
      <button
        type="button"
        className="stepper-inline"
        aria-label={`Diminuir ${label}`}
        disabled={disabled}
        onClick={() => onChange(clamp(value - 1, 0, 30))}
      >
        −
      </button>
      <div className="template-cell-value">
        <EditableNumber
          className="template-number-input"
          label={label}
          value={value}
          min={0}
          max={30}
          step={1}
          onChange={onChange}
          disabled={disabled}
        />
        <small>{unit}</small>
      </div>
      <button
        type="button"
        className="stepper-inline"
        aria-label={`Aumentar ${label}`}
        disabled={disabled}
        onClick={() => onChange(clamp(value + 1, 0, 30))}
      >
        +
      </button>
    </div>
  )
}

function WorkoutTemplateFields({
  template,
  onChange,
  labelPrefix,
  isEditing,
}: {
  template: WorkoutTemplate
  onChange: (template: WorkoutTemplate) => void
  labelPrefix: string
  isEditing: boolean
}) {
  const updateArray = (field: 'reps' | 'reserveReps', index: number, value: number) => {
    const nextValues = [...template[field]]
    nextValues[index] = clamp(value, 0, 30)
    onChange({ ...template, [field]: nextValues })
  }

  const addSeries = () => {
    onChange({
      ...template,
      reps: [...template.reps, template.reps.at(-1) ?? 10],
      reserveReps: [...template.reserveReps, template.reserveReps.at(-1) ?? 0],
    })
  }

  const removeSeries = () => {
    if (template.reps.length <= 1) return
    onChange({
      ...template,
      reps: template.reps.slice(0, -1),
      reserveReps: template.reserveReps.slice(0, -1),
    })
  }

  const seriesActions = (label: string) => (
    <div className="template-series-actions">
      <button
        type="button"
        className="template-add-series"
        aria-label={`Remover série de ${labelPrefix}, ${label}`}
        onClick={removeSeries}
        disabled={!isEditing || template.reps.length <= 1}
      >
        −
      </button>
      <button
        type="button"
        className="template-add-series"
        aria-label={`Adicionar série em ${labelPrefix}, ${label}`}
        onClick={addSeries}
        disabled={!isEditing}
      >
        +
      </button>
    </div>
  )

  return (
    <>
      <div className="template-section">
        <div className="template-row-header">
          <span>Reps em cada série</span>
          {seriesActions('reps')}
        </div>
        <div className="template-row-cells">
          {template.reps.map((value, index) => (
            <TemplateCell
              key={`${labelPrefix}-reps-${index}`}
              label={`${labelPrefix}, reps da série ${index + 1}`}
              value={value}
              unit="reps"
              disabled={!isEditing}
              onChange={(nextValue) => updateArray('reps', index, nextValue)}
            />
          ))}
        </div>
      </div>

      <div className="template-section">
        <div className="template-row-header">
          <span>Reps em reserva</span>
          {seriesActions('reps em reserva')}
        </div>
        <div className="template-row-cells">
          {template.reserveReps.map((value, index) => (
            <TemplateCell
              key={`${labelPrefix}-reserve-${index}`}
              label={`${labelPrefix}, reps em reserva da série ${index + 1}`}
              value={value}
              unit="reps"
              disabled={!isEditing}
              onChange={(nextValue) => updateArray('reserveReps', index, nextValue)}
            />
          ))}
        </div>
      </div>

      <div className="template-field">
        <NumericField
          label={`${labelPrefix}, descanso`}
          value={template.restSeconds}
          unit="s"
          min={30}
          max={240}
          step={15}
          disabled={!isEditing}
          onChange={(restSeconds) => onChange({ ...template, restSeconds })}
        />
      </div>
    </>
  )
}

function WorkoutTemplatePreview({ template }: { template: WorkoutTemplate }) {
  return (
    <>
      <div className="template-section">
        <div className="template-row-header">
          <span>Reps em cada série</span>
        </div>
        <div className="template-row-cells">
          {template.reps.map((value, index) => (
            <div className="template-cell template-cell-readonly" key={`preview-reps-${index}`}>
              <span>{value}</span>
              <small>reps</small>
            </div>
          ))}
        </div>
      </div>

      <div className="template-section">
        <div className="template-row-header">
          <span>Reps em reserva</span>
        </div>
        <div className="template-row-cells">
          {template.reserveReps.map((value, index) => (
            <div className="template-cell template-cell-readonly" key={`preview-reserve-${index}`}>
              <span>{value}</span>
              <small>reps</small>
            </div>
          ))}
        </div>
      </div>

      <div className="template-field template-field-readonly">
        <span>Descanso</span>
        <strong>{template.restSeconds} s</strong>
      </div>
    </>
  )
}

function templateSummary(template: WorkoutTemplate) {
  return `${template.reps.join(' / ')} reps · ${template.restSeconds} s · ${template.reserveReps.join(' / ')} em reserva`
}

function MicrocycleScreen({
  cycleName,
  mesocycle,
  weekIndex,
  template,
  initialIsEditing,
  onBack,
  onTemplateChange,
  onOpenTraining,
}: {
  cycleName: string
  mesocycle: Mesocycle
  weekIndex: number
  template: WorkoutTemplate
  initialIsEditing: boolean
  onBack: () => void
  onTemplateChange: (template: WorkoutTemplate) => void
  onOpenTraining: (trainingIndex: number) => void
}) {
  const [isEditing, setIsEditing] = useState(initialIsEditing)
  const weekTitle = `Semana ${weekIndex + 1}`
  const trainingCount = mesocycle.weeklyFrequency
  const updateSeries = (field: 'reps' | 'reserveReps', index: number, value: number) => {
    const nextValues = [...template[field]]
    nextValues[index] = clamp(value, 0, 30)
    onTemplateChange({ ...template, [field]: nextValues })
  }
  const trainingSummaries = Array.from({ length: trainingCount }, (_, index) => {
    const exercises = template.trainingExercises?.[index] ??
      (index === 0 ? template.exercises : undefined) ?? []
    return {
      name: template.trainingNames?.[index] ?? `Treino ${index + 1}`,
      exercises: exercises.length,
      sets: exercises.reduce((total, exercise) => total + exercise.sets.length, 0),
    }
  })

  return (
    <div className="app-shell">
      <div className="cycle-screen microcycle-detail-screen">
        <header className="header-block">
          <TopNav />
        </header>

        <main className="content-block microcycle-detail-content">
          <nav className="workout-breadcrumb" aria-label="Caminho do microciclo">
            <span>{cycleName}</span>
            <span className="breadcrumb-chevron" aria-hidden="true">›</span>
            <button type="button" onClick={onBack}>{mesocycle.name}</button>
            <span className="breadcrumb-chevron" aria-hidden="true">›</span>
            <span className="breadcrumb-current">{weekTitle}</span>
          </nav>

          <section className="microcycle-detail-header">
            <div className="cycle-label">MICROCICLO</div>
            <div className="cycle-name-row microcycle-name-row">
              <h1>{weekTitle}</h1>
              <button
                type="button"
                className="cycle-edit-mode-button"
                onClick={() => setIsEditing((editing) => !editing)}
                aria-label={isEditing ? 'Concluir edição do microciclo' : 'Editar microciclo'}
              >
                {isEditing ? 'Concluir' : 'Editar'}
              </button>
            </div>
          </section>

          <p className="workout-overview">
            {trainingCount} {trainingCount === 1 ? 'treino' : 'treinos'}
            <span>·</span> {trainingSummaries[0]?.exercises ?? 0} exercícios
            <span>·</span> {trainingSummaries[0]?.sets ?? 0} séries
          </p>

          <section className="workout-goal-card" aria-label="Template do microciclo">
            <div className="microcycle-goal-content">
              <span className="workout-eyebrow">META DO MICROCICLO</span>

              <div className="microcycle-template-group">
                <span className="microcycle-template-label">Reps</span>
                {isEditing ? (
                  <div className="template-row-cells">
                    {template.reps.map((value, index) => (
                      <TemplateCell
                        key={`microcycle-reps-${index}`}
                        label={`${weekTitle}, reps da série ${index + 1}`}
                        value={value}
                        unit="reps"
                        onChange={(nextValue) => updateSeries('reps', index, nextValue)}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="workout-goal-sets">
                    {template.reps.map((value, index) => (
                      <div className="workout-goal-set" key={`week-goal-${index}`}>
                        <span>Série {index + 1}</span>
                        <strong>{value}<small> reps</small></strong>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="microcycle-template-group">
                <span className="microcycle-template-label">Reps em reserva</span>
                {isEditing ? (
                  <div className="template-row-cells">
                    {template.reserveReps.map((value, index) => (
                      <TemplateCell
                        key={`microcycle-reserve-${index}`}
                        label={`${weekTitle}, reps em reserva da série ${index + 1}`}
                        value={value}
                        unit="reps"
                        onChange={(nextValue) => updateSeries('reserveReps', index, nextValue)}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="workout-goal-sets">
                    {template.reserveReps.map((value, index) => (
                      <div className="workout-goal-set" key={`week-reserve-${index}`}>
                        <span>Série {index + 1}</span>
                        <strong>{value}<small> reps</small></strong>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {isEditing ? (
                <NumericField
                  label="Tempo de descanso"
                  value={template.restSeconds}
                  unit="s"
                  min={30}
                  max={240}
                  step={15}
                  onChange={(restSeconds) => onTemplateChange({ ...template, restSeconds })}
                />
              ) : (
                <div className="microcycle-rest-summary">
                  <span>Tempo de descanso</span>
                  <strong>{template.restSeconds} s</strong>
                </div>
              )}
            </div>
          </section>

          <section className="workout-exercises microcycle-training-list">
            <h2>Treinos</h2>
            <div className="workout-exercise-list">
              {trainingSummaries.map((summary, index) => (
                <button
                  type="button"
                  className="microcycle-training-card"
                  key={index}
                  onClick={() => onOpenTraining(index)}
                  aria-label={`Abrir ${summary.name}`}
                >
                  <span className="exercise-index">{index + 1}</span>
                  <span className="exercise-card-copy">
                    <strong>{summary.name}</strong>
                    <small>{summary.exercises} exercícios · {summary.sets} séries · ~45 min</small>
                  </span>
                  <span className="exercise-chevron" aria-hidden="true">
                    <img src={workoutChevronDown} alt="" />
                  </span>
                </button>
              ))}
            </div>
          </section>

          {isEditing && (
            <button
              type="button"
              className="primary-action"
              onClick={() => setIsEditing(false)}
            >
              <img src={checkIcon} alt="" aria-hidden="true" />
              <span>Salvar microciclo</span>
            </button>
          )}
        </main>
      </div>
    </div>
  )
}

function ExerciseSetInput({
  label,
  value,
  unit,
  min,
  max,
  onChange,
}: {
  label: string
  value: number
  unit: string
  min: number
  max: number
  onChange: (value: number) => void
}) {
  return (
    <label className="exercise-set-input">
      <button
        type="button"
        className="exercise-quantity-button"
        aria-label={`Diminuir ${label}`}
        onClick={() => onChange(clamp(value - 1, min, max))}
      >
        −
      </button>
      <input
        type="number"
        min={min}
        max={max}
        aria-label={label}
        value={value}
        onChange={(event) => {
          const nextValue = Number(event.target.value)
          if (Number.isFinite(nextValue)) onChange(clamp(nextValue, min, max))
        }}
      />
      <small>{unit}</small>
      <button
        type="button"
        className="exercise-quantity-button"
        aria-label={`Aumentar ${label}`}
        onClick={() => onChange(clamp(value + 1, min, max))}
      >
        +
      </button>
    </label>
  )
}

function SelectedWorkoutScreen({
  cycleName,
  mesocycleName,
  weekIndex,
  trainingIndex,
  trainingCount,
  template,
  onSaveToMicrocycle,
  onSaveToMesocycle,
}: {
  cycleName: string
  mesocycleName: string
  weekIndex: number
  trainingIndex: number
  trainingCount: number
  template: WorkoutTemplate
  onSaveToMicrocycle: (template: WorkoutTemplate) => void
  onSaveToMesocycle: (template: WorkoutTemplate) => void
}) {
  const savedTrainingExercises =
    template.trainingExercises?.[trainingIndex] ??
    (trainingIndex === 0 ? template.exercises : undefined)
  const defaultTrainingTitle = `Treino ${trainingIndex + 1}`
  const [trainingName, setTrainingName] = useState(
    template.trainingNames?.[trainingIndex] ?? defaultTrainingTitle,
  )
  const [exercises, setExercises] = useState<WorkoutExercise[]>(() =>
    savedTrainingExercises?.map((exercise) => ({
      ...exercise,
      sets: exercise.sets.map((set) => ({ ...set })),
    })) ?? [],
  )
  const [expandedExerciseIds, setExpandedExerciseIds] = useState<string[]>([
    exercises[0]?.id ?? '',
  ])
  const [isEditing, setIsEditing] = useState(() => exercises.length === 0)
  const [remainingSeconds, setRemainingSeconds] = useState(template.restSeconds)
  const [timerRunning, setTimerRunning] = useState(false)
  const weekTitle = `Semana ${weekIndex + 1}`
  const trainingTitle = trainingName.trim() || defaultTrainingTitle
  const totalSets = exercises.reduce((total, exercise) => total + exercise.sets.length, 0)

  useEffect(() => {
    if (!timerRunning || remainingSeconds <= 0) return
    const timerId = window.setInterval(() => {
      setRemainingSeconds((seconds) => Math.max(0, seconds - 1))
    }, 1000)
    return () => window.clearInterval(timerId)
  }, [remainingSeconds, timerRunning])

  const updateSet = (
    exerciseId: string,
    setIndex: number,
    update: Partial<WorkoutSet>,
  ) => {
    setExercises((current) =>
      current.map((exercise) =>
        exercise.id === exerciseId
          ? {
              ...exercise,
              sets: exercise.sets.map((set, index) =>
                index === setIndex ? { ...set, ...update } : set,
              ),
            }
          : exercise,
      ),
    )
  }

  const toggleExpanded = (exerciseId: string) => {
    setExpandedExerciseIds((current) =>
      current.includes(exerciseId)
        ? current.filter((id) => id !== exerciseId)
        : [...current, exerciseId],
    )
  }

  const addExercise = () => {
    const id = `exercise-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
    const exercise: WorkoutExercise = {
      id,
      name: '',
      detail: '',
      weightUnit: 'kg',
      sets: template.reps.map((reps) => ({ reps, weight: 0, completed: false })),
    }
    setExercises((current) => [...current, exercise])
    setExpandedExerciseIds((current) => [...current, id])
  }

  const updateExercise = (exerciseId: string, update: Partial<WorkoutExercise>) => {
    setExercises((current) =>
      current.map((exercise) =>
        exercise.id === exerciseId ? { ...exercise, ...update } : exercise,
      ),
    )
  }

  const removeExercise = (exerciseId: string) => {
    setExercises((current) => current.filter((exercise) => exercise.id !== exerciseId))
    setExpandedExerciseIds((current) => current.filter((id) => id !== exerciseId))
  }

  const saveWorkout = (destination: 'microcycle' | 'mesocycle') => {
    const trainingExercises = Array.from({ length: trainingCount }, (_, index) => {
      const savedExercises = template.trainingExercises?.[index] ??
        (index === 0 ? template.exercises : undefined)
      return savedExercises?.map((exercise) => ({
        ...exercise,
        sets: exercise.sets.map((set) => ({ ...set })),
      })) ?? []
    })
    trainingExercises[trainingIndex] = exercises
    const updatedTemplate = {
      ...template,
      trainingExercises,
      trainingNames: Array.from({ length: trainingCount }, (_, index) =>
        index === trainingIndex
          ? trainingName.trim() || `Treino ${index + 1}`
          : template.trainingNames?.[index] ?? `Treino ${index + 1}`,
      ),
      ...(trainingIndex === 0 ? { exercises } : {}),
    }
    if (destination === 'microcycle') onSaveToMicrocycle(updatedTemplate)
    else onSaveToMesocycle(updatedTemplate)
  }

  const timerLabel = `${String(Math.floor(remainingSeconds / 60)).padStart(2, '0')}:${String(remainingSeconds % 60).padStart(2, '0')}`
  const timerIsRunning = timerRunning && remainingSeconds > 0

  return (
    <div className="app-shell">
      <div className="cycle-screen selected-workout-screen">
        <header className="header-block">
          <TopNav />
        </header>

        <main className="content-block selected-workout-content">
          <nav className="workout-breadcrumb" aria-label="Caminho do treino">
            <span>{cycleName}</span>
            <span className="breadcrumb-chevron" aria-hidden="true">›</span>
            <button type="button" onClick={() => saveWorkout('mesocycle')}>{mesocycleName}</button>
            <span className="breadcrumb-chevron" aria-hidden="true">›</span>
            <button type="button" onClick={() => saveWorkout('microcycle')}>{weekTitle}</button>
            <span className="breadcrumb-chevron" aria-hidden="true">›</span>
            <span className="breadcrumb-current">{trainingTitle}</span>
          </nav>

          <section className="selected-training-header">
            <div className="cycle-label">TREINO · {isEditing ? 'EDIÇÃO' : 'EXECUÇÃO'}</div>
            <div className="cycle-name-row selected-training-name-row">
              {isEditing ? (
                <input
                  aria-label="Nome do treino"
                  className="cycle-name-input bigger"
                  value={trainingName}
                  onChange={(event) => setTrainingName(event.target.value)}
                />
              ) : (
                <h1>{trainingTitle}</h1>
              )}
              <button
                type="button"
                className="cycle-edit-mode-button"
                onClick={() => setIsEditing((editing) => !editing)}
                aria-label={isEditing ? 'Concluir edição do treino' : 'Editar treino'}
              >
                {isEditing ? 'Concluir' : 'Editar'}
              </button>
            </div>
          </section>

          <p className="workout-overview">
            {exercises.length} exercícios <span>·</span> {totalSets} séries <span>·</span> ~45 min
          </p>

          <section className="workout-goal-card" aria-label="Meta por exercício">
            <span className="workout-eyebrow">META DO MICROCICLO</span>
            <div className="workout-goal-sets">
              {template.reps.map((reps, index) => (
                <div className="workout-goal-set" key={`goal-${index}`}>
                  <span>Série {index + 1}</span>
                  <strong>{reps}<small> reps</small></strong>
                </div>
              ))}
            </div>
            <div className="workout-goal-reserve-sets">
              {template.reserveReps.map((reserve, index) => (
                <div className="workout-goal-reserve-set" key={`reserve-goal-${index}`}>
                  <span>Série {index + 1}</span>
                  <strong>{reserve}<small> reps</small></strong>
                </div>
              ))}
            </div>
            <div className="workout-goal-details">
              <span><img src={workoutRestIcon} alt="" aria-hidden="true" /> {template.restSeconds} s de descanso</span>
            </div>

            <div className="workout-rest-timer">
              <div className="rest-timer-readout">
                <span className="workout-eyebrow">DESCANSO</span>
                <strong>{timerLabel}</strong>
              </div>
              <button
                type="button"
                className="timer-toggle-button"
                onClick={() => {
                  if (remainingSeconds === 0) {
                    setRemainingSeconds(template.restSeconds)
                    setTimerRunning(true)
                    return
                  }
                  setTimerRunning((running) => !running)
                }}
              >
                <span aria-hidden="true">{timerIsRunning ? '■' : '▶'}</span>
                {timerIsRunning ? 'Parar' : remainingSeconds === 0 ? 'Reiniciar' : 'Iniciar'}
              </button>
            </div>
          </section>

          <section className="workout-exercises">
            <h2>Exercícios</h2>
            {isEditing && exercises.length === 0 && (
              <div className="empty-card">
                <p>Adicione um exercício ao seu treino.</p>
              </div>
            )}
            {isEditing && (
              <button type="button" className="secondary-action" onClick={addExercise}>
                <img src={plusIcon} alt="" aria-hidden="true" />
                <span>Adicionar exercício</span>
              </button>
            )}
            <div className="workout-exercise-list">
              {exercises.map((exercise, exerciseIndex) => {
                const expanded = expandedExerciseIds.includes(exercise.id)
                const repsSummary = exercise.sets.map((set) => set.reps).join(' / ')
                const weightSummary = exercise.sets[0]?.weight ?? 0

                return (
                  <article
                    className={`workout-exercise-card${expanded ? ' expanded' : ''}`}
                    key={exercise.id}
                  >
                    {isEditing ? (
                      <div className="exercise-card-header exercise-card-header-static">
                        <span className="exercise-index">{exerciseIndex + 1}</span>
                        <span className="exercise-edit-fields">
                          <input
                            type="text"
                            aria-label={`Nome do exercício ${exerciseIndex + 1}`}
                            placeholder="Nome do exercício"
                            value={exercise.name}
                            onChange={(event) =>
                              updateExercise(exercise.id, { name: event.target.value })
                            }
                          />
                          <input
                            type="text"
                            aria-label={`Categoria do exercício ${exerciseIndex + 1}`}
                            placeholder="Categoria"
                            value={exercise.detail}
                            onChange={(event) =>
                              updateExercise(exercise.id, { detail: event.target.value })
                            }
                          />
                        </span>
                        <button
                          type="button"
                          className="remove-exercise-button"
                          aria-label={`Excluir exercício ${exerciseIndex + 1}`}
                          onClick={() => removeExercise(exercise.id)}
                        >
                          ×
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        className="exercise-card-header"
                        aria-expanded={expanded}
                        onClick={() => toggleExpanded(exercise.id)}
                      >
                        <span className="exercise-index">{exerciseIndex + 1}</span>
                        <span className="exercise-card-copy">
                          <strong>{exercise.name || 'Novo exercício'}</strong>
                          <small>
                            {expanded
                              ? exercise.detail || 'Sem categoria'
                              : `${repsSummary} reps · ${weightSummary} ${exercise.weightUnit}`}
                          </small>
                        </span>
                        <span className={`exercise-chevron${expanded ? ' expanded' : ''}`} aria-hidden="true">
                          <img src={expanded ? workoutChevronUp : workoutChevronDown} alt="" />
                        </span>
                      </button>
                    )}

                    {(isEditing || expanded) && (
                      <div className="exercise-sets">
                        {exercise.sets.map((set, setIndex) => (
                          <div
                            className={`exercise-set-row${set.completed ? ' completed' : ''}`}
                            key={`${exercise.id}-set-${setIndex}`}
                          >
                            <span className="exercise-set-index">
                              {exerciseIndex + 1}.{setIndex + 1}
                            </span>
                            <ExerciseSetInput
                              label={`${exercise.name}, série ${setIndex + 1}, reps`}
                              value={set.reps}
                              unit="reps"
                              min={0}
                              max={100}
                              onChange={(reps) => updateSet(exercise.id, setIndex, { reps })}
                            />
                            <ExerciseSetInput
                              label={`${exercise.name}, série ${setIndex + 1}, carga`}
                              value={set.weight}
                              unit={exercise.weightUnit.toUpperCase()}
                              min={0}
                              max={999}
                              onChange={(weight) => updateSet(exercise.id, setIndex, { weight })}
                            />
                            <button
                              type="button"
                              className={`set-complete-button${set.completed ? ' completed' : ''}`}
                              aria-label={`${set.completed ? 'Desmarcar' : 'Marcar'} série ${setIndex + 1} como concluída`}
                              aria-pressed={set.completed}
                              onClick={() => {
                                const completed = !set.completed
                                updateSet(exercise.id, setIndex, { completed })
                                if (completed) {
                                  setRemainingSeconds(template.restSeconds)
                                  setTimerRunning(true)
                                }
                              }}
                            >
                              <img src={workoutCheckIcon} alt="" aria-hidden="true" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </article>
                )
              })}
            </div>
          </section>

          {isEditing && (
            <button
              type="button"
              className="primary-action"
              onClick={() => saveWorkout('microcycle')}
            >
              <img src={checkIcon} alt="" aria-hidden="true" />
              <span>Salvar treino</span>
            </button>
          )}

        </main>
      </div>
    </div>
  )
}

function MesocycleEditorScreen({
  cycleName,
  initialMesocycle,
  isEditing,
  onEditModeChange,
  onBack,
  onSave,
}: {
  cycleName: string
  initialMesocycle: Mesocycle | null
  isEditing: boolean
  onEditModeChange: (editing: boolean) => void
  onBack: () => void
  onSave: (mesocycle: Mesocycle) => void
}) {
  const [name, setName] = useState(initialMesocycle?.name ?? 'Hipertrofia')
  const [duration, setDuration] = useState(initialMesocycle?.duration ?? 4)
  const [weeklyFrequency, setWeeklyFrequency] = useState(initialMesocycle?.weeklyFrequency ?? 3)
  const [sameWeeks, setSameWeeks] = useState(initialMesocycle?.sameWeeks ?? true)
  const [editingWeek, setEditingWeek] = useState<number | null>(null)
  const [selectedTrainingIndex, setSelectedTrainingIndex] = useState<number | null>(null)
  const [weeklyTemplates, setWeeklyTemplates] = useState<WorkoutTemplate[]>(
    () =>
      initialMesocycle?.weeklyTemplates ??
      Array.from({ length: 4 }, createDefaultTemplate),
  )

  const microcycles = useMemo(
    () =>
      Array.from({ length: duration }, (_, index) => ({
        id: index + 1,
        title: `Semana ${index + 1}`,
        subtitle: templateSummary(weeklyTemplates[index] ?? createDefaultTemplate()),
      })),
    [duration, weeklyTemplates],
  )

  const updateDuration = (nextDuration: number) => {
    const normalizedDuration = clamp(nextDuration, 1, 12)
    setDuration(normalizedDuration)
    setWeeklyTemplates((current) =>
      Array.from({ length: normalizedDuration }, (_, index) => {
        const template = current[index] ?? current[current.length - 1] ?? createDefaultTemplate()
        return { ...template, reps: [...template.reps], reserveReps: [...template.reserveReps] }
      }),
    )
  }

  const updateTemplate = (
    index: number,
    template: WorkoutTemplate,
    applyToAllWeeks = sameWeeks,
  ) => {
    setWeeklyTemplates((current) =>
      current.map((currentTemplate, currentIndex) =>
        applyToAllWeeks || currentIndex === index ? template : currentTemplate,
      ),
    )
  }

  const toggleSameWeeks = (checked: boolean) => {
    setSameWeeks(checked)
    if (checked) {
      const commonTemplate = weeklyTemplates[0] ?? createDefaultTemplate()
      setWeeklyTemplates(
        Array.from({ length: duration }, () => ({
          ...commonTemplate,
          reps: [...commonTemplate.reps],
          reserveReps: [...commonTemplate.reserveReps],
        })),
      )
    } else {
      setWeeklyTemplates((current) =>
        Array.from({ length: duration }, (_, index) => {
          const template = current[index] ?? current[0] ?? createDefaultTemplate()
          return { ...template, reps: [...template.reps], reserveReps: [...template.reserveReps] }
        }),
      )
    }
  }

  const saveMesocycle = () => {
    const normalizedName = name.trim()
    if (!normalizedName) return

    onSave({
      id: initialMesocycle?.id ?? `mesocycle-${Date.now()}`,
      name: normalizedName,
      duration,
      weeklyFrequency,
      sameWeeks,
      weeklyTemplates,
    })
  }

  if (editingWeek !== null && selectedTrainingIndex !== null) {
    return (
      <SelectedWorkoutScreen
        key={`${editingWeek}-${selectedTrainingIndex}`}
        cycleName={cycleName}
        mesocycleName={name}
        weekIndex={editingWeek}
        trainingIndex={selectedTrainingIndex}
        trainingCount={weeklyFrequency}
        template={weeklyTemplates[editingWeek] ?? createDefaultTemplate()}
        onSaveToMicrocycle={(template) => {
          updateTemplate(editingWeek, template)
          setSelectedTrainingIndex(null)
        }}
        onSaveToMesocycle={(template) => {
          updateTemplate(editingWeek, template)
          setSelectedTrainingIndex(null)
          setEditingWeek(null)
        }}
      />
    )
  }

  if (editingWeek !== null) {
    return (
      <MicrocycleScreen
        cycleName={cycleName}
        mesocycle={{
          id: 'new-mesocycle',
          name,
          duration,
          weeklyFrequency,
          sameWeeks,
          weeklyTemplates,
        }}
        weekIndex={editingWeek}
        template={weeklyTemplates[editingWeek] ?? createDefaultTemplate()}
        initialIsEditing={isEditing}
        onBack={() => setEditingWeek(null)}
        onTemplateChange={(template) => updateTemplate(editingWeek, template)}
        onOpenTraining={setSelectedTrainingIndex}
      />
    )
  }

  return (
    <div className="app-shell">
      <div className="cycle-screen mesocycle-screen">
        <header className="header-block">
          <TopNav />
        </header>

        <div className="screen-indicator" aria-hidden="true">
          <span />
        </div>

        <main className="content-block mesocycle-content">
          <nav className="workout-breadcrumb" aria-label="Caminho do mesociclo">
            <button type="button" onClick={onBack}>Ciclo {cycleName}</button>
            <span className="breadcrumb-chevron" aria-hidden="true">›</span>
            <span className="breadcrumb-current">
              {name.trim() || (initialMesocycle ? initialMesocycle.name : 'Novo mesociclo')}
            </span>
          </nav>

          <section className="mesocycle-header-block">
            <div className="cycle-label">
              MESOCICLO · {isEditing ? (initialMesocycle ? 'EDIÇÃO' : 'NOVO') : 'VISUALIZAÇÃO'}
            </div>

            <div className="cycle-name-row mesocycle-name-row">
              {isEditing ? (
                <input
                  aria-label="Nome do mesociclo"
                  className="cycle-name-input bigger mesocycle-name-input"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                />
              ) : (
                <h1>{name}</h1>
              )}
              <button
                type="button"
                className="cycle-edit-mode-button"
                onClick={() => onEditModeChange(!isEditing)}
                aria-label={isEditing ? 'Concluir edição do mesociclo' : 'Editar mesociclo'}
              >
                {isEditing ? 'Concluir' : 'Editar'}
              </button>
            </div>
          </section>

          <div className="info-block">
            <h3>Informações</h3>

            {isEditing ? (
              <div className="field-grid">
                <NumericField
                  label="Duração"
                  value={duration}
                  unit="semanas"
                  min={1}
                  max={12}
                  onChange={updateDuration}
                />

                <NumericField
                  label="Frequência semanal"
                  value={weeklyFrequency}
                  unit="x/semana"
                  min={1}
                  max={7}
                  onChange={setWeeklyFrequency}
                />
              </div>
            ) : (
              <div className="field-grid mesocycle-info-preview">
                <div className="numeric-field">
                  <div className="numeric-field-header"><span>Duração</span></div>
                  <div className="numeric-readout"><strong>{duration}</strong><span>semanas</span></div>
                </div>
                <div className="numeric-field">
                  <div className="numeric-field-header"><span>Frequência semanal</span></div>
                  <div className="numeric-readout"><strong>{weeklyFrequency}</strong><span>x/semana</span></div>
                </div>
              </div>
            )}
          </div>

          <section className="template-card">
            <div className="template-header">
              <h3>Template dos treinos</h3>
            </div>

            <p className="template-subtitle">
              {isEditing
                ? 'Valores iniciais para cada treino. Você pode ajustar os números diretamente.'
                : 'Valores do template dos treinos deste mesociclo.'}
            </p>

            {isEditing && (
              <label className="same-weeks-toggle">
                <input
                  type="checkbox"
                  checked={sameWeeks}
                  onChange={(event) => toggleSameWeeks(event.target.checked)}
                />
                <span>Todas as semanas iguais</span>
              </label>
            )}

            {isEditing ? (
              sameWeeks ? (
                <WorkoutTemplateFields
                  template={weeklyTemplates[0] ?? createDefaultTemplate()}
                  labelPrefix="Template"
                  isEditing={isEditing}
                  onChange={(template) => updateTemplate(0, template)}
                />
              ) : (
                weeklyTemplates.map((template, index) => (
                  <section className="template-week" key={`week-template-${index}`}>
                    <h4>Semana {index + 1}</h4>
                    <WorkoutTemplateFields
                      template={template}
                      labelPrefix={`Semana ${index + 1}`}
                      isEditing={isEditing}
                      onChange={(nextTemplate) => updateTemplate(index, nextTemplate)}
                    />
                  </section>
                ))
              )
            ) : sameWeeks ? (
              <WorkoutTemplatePreview template={weeklyTemplates[0] ?? createDefaultTemplate()} />
            ) : (
              weeklyTemplates.map((template, index) => (
                <section className="template-week" key={`week-preview-${index}`}>
                  <h4>Semana {index + 1}</h4>
                  <WorkoutTemplatePreview template={template} />
                </section>
              ))
            )}
          </section>

          <section className="microcycle-summary">
            <div className="summary-header-row">
              <h3>Microciclos</h3>
              <span>{duration} semanas</span>
            </div>

            <p>
              A duração gera {duration} microciclos, cada um com seu template semanal.
            </p>

            <div className="microcycle-list">
              {microcycles.map((microcycle) => (
                <button
                  type="button"
                  key={microcycle.id}
                  className="microcycle-item microcycle-item-button"
                  onClick={() => setEditingWeek(microcycle.id - 1)}
                  aria-label={`Abrir ${microcycle.title}`}
                >
                  <div className="microcycle-badge">{String(microcycle.id).padStart(2, '0')}</div>
                  <div className="microcycle-copy">
                    <div className="microcycle-title-row">
                      <strong>{microcycle.title}</strong>
                      <span>{weeklyFrequency}x/semana</span>
                    </div>
                    <small>{microcycle.subtitle}</small>
                  </div>

                  <div className="microcycle-arrow" aria-hidden="true">
                    <span>&gt;</span>
                  </div>
                </button>
              ))}
            </div>
          </section>

          {isEditing && (
            <div className="mesocycle-actions">
              <button
                type="button"
                className="primary-action"
                onClick={saveMesocycle}
                disabled={!name.trim()}
              >
                <img src={checkIcon} alt="" aria-hidden="true" />
                <span>Salvar mesociclo</span>
              </button>

              <p className="save-helper">
                Salve o ciclo na tela anterior para guardar as alterações neste dispositivo.
              </p>
            </div>
          )}
        </main>
      </div>
    </div>
  )
}

export default function App() {
  const [storedState, setStoredState] = useState(readStoredCycles)
  const [view, setView] = useState<'start' | 'form' | 'cycle' | 'mesocycle'>('start')
  const [cycleNameInput, setCycleNameInput] = useState('MAX')
  const [activeCycle, setActiveCycle] = useState<TrainingCycle | null>(null)
  const [editingMesocycleId, setEditingMesocycleId] = useState<string | null>(null)
  const [isEditingCycle, setIsEditingCycle] = useState(false)
  const [isEditingMesocycle, setIsEditingMesocycle] = useState(true)

  const updateCycle = (updater: (current: TrainingCycle) => TrainingCycle) => {
    setActiveCycle((current) => (current ? updater(current) : current))
    setStoredState((current) => ({ ...current, message: null }))
  }

  const handleCreateCycle = () => {
    setCycleNameInput('MAX')
    setView('form')
  }

  const handleConfirmCycleName = () => {
    const name = cycleNameInput.trim()
    if (!name) return
    const newCycle: TrainingCycle = {
      id: `cycle-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      name,
      mesocycles: [],
    }
    setActiveCycle(newCycle)
    setIsEditingCycle(true)
    setStoredState((current) => ({ ...current, message: null }))
    setView('cycle')
  }

  const handleOpenCycle = (id: string) => {
    const selectedCycle = storedState.cycles.find((item) => item.id === id)
    if (!selectedCycle) return
    setActiveCycle(selectedCycle)
    setIsEditingCycle(selectedCycle.mesocycles.length === 0)
    setStoredState((current) => ({ ...current, message: null }))
    setView('cycle')
  }

  const handleBackToHome = () => {
    setActiveCycle(null)
    setEditingMesocycleId(null)
    setIsEditingCycle(false)
    setView('start')
  }

  const handleOpenMesocycle = () => {
    setEditingMesocycleId(null)
    setIsEditingMesocycle(true)
    setView('mesocycle')
  }

  const handleEditMesocycle = (id: string) => {
    setEditingMesocycleId(id)
    setIsEditingMesocycle(true)
    setView('mesocycle')
  }

  const handleBackToCycle = () => {
    setView('cycle')
  }

  const handleSaveMesocycle = (mesocycle: Mesocycle) => {
    updateCycle((current) => {
      const existingIndex = current.mesocycles.findIndex((item) => item.id === mesocycle.id)
      const mesocycles = [...current.mesocycles]
      if (existingIndex === -1) {
        mesocycles.push(mesocycle)
      } else {
        mesocycles[existingIndex] = mesocycle
      }
      return { ...current, mesocycles }
    })
    setView('cycle')
  }

  const handleDeleteMesocycle = (id: string) => {
    const mesocycle = activeCycle?.mesocycles.find((item) => item.id === id)
    if (!mesocycle || !window.confirm(`Excluir o mesociclo "${mesocycle.name}"?`)) return
    updateCycle((current) => ({
      ...current,
      mesocycles: current.mesocycles.filter((item) => item.id !== id),
    }))
  }

  const handleSaveCycle = () => {
    if (!activeCycle) return
    const cycleToSave = { ...activeCycle, name: activeCycle.name.trim() || 'MAX' }
    const cycles = [...storedState.cycles]
    const existingIndex = cycles.findIndex((item) => item.id === cycleToSave.id)
    if (existingIndex === -1) {
      cycles.push(cycleToSave)
    } else {
      cycles[existingIndex] = cycleToSave
    }

    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cycles))
      setActiveCycle(cycleToSave)
      setStoredState({ cycles, message: 'Ciclo salvo neste dispositivo.' })
    } catch (error) {
      const detail = error instanceof Error ? ` ${error.message}` : ''
      setStoredState((current) => ({
        ...current,
        message: `Não foi possível salvar os ciclos neste dispositivo.${detail}`,
      }))
    }
  }

  if (view === 'start') {
    return (
      <InitialCreateCycleScreen
        cycles={storedState.cycles}
        onCreate={handleCreateCycle}
        onOpenCycle={handleOpenCycle}
        message={storedState.message}
      />
    )
  }

  if (view === 'form') {
    return (
      <CreateCycleForm
        value={cycleNameInput}
        onChange={setCycleNameInput}
        onConfirm={handleConfirmCycleName}
        onBack={handleBackToHome}
      />
    )
  }

  if (view === 'mesocycle' && activeCycle) {
    const initialMesocycle =
      activeCycle.mesocycles.find((mesocycle) => mesocycle.id === editingMesocycleId) ?? null
    return (
      <MesocycleEditorScreen
        key={initialMesocycle?.id ?? 'new-mesocycle'}
        cycleName={activeCycle.name}
        initialMesocycle={initialMesocycle}
        isEditing={isEditingMesocycle}
        onEditModeChange={setIsEditingMesocycle}
        onBack={handleBackToCycle}
        onSave={handleSaveMesocycle}
      />
    )
  }

  if (!activeCycle) {
    return (
      <InitialCreateCycleScreen
        cycles={storedState.cycles}
        onCreate={handleCreateCycle}
        onOpenCycle={handleOpenCycle}
        message={storedState.message}
      />
    )
  }

  return (
    <CycleScreen
      cycle={activeCycle}
      isEditing={isEditingCycle}
      onBack={handleBackToHome}
      onEditModeChange={setIsEditingCycle}
      onNameChange={(name) => updateCycle((current) => ({ ...current, name }))}
      onAddMesocycle={handleOpenMesocycle}
      onOpenMesocycle={(id, editing) => {
        setEditingMesocycleId(id)
        setIsEditingMesocycle(editing)
        setView('mesocycle')
      }}
      onEditMesocycle={handleEditMesocycle}
      onDeleteMesocycle={handleDeleteMesocycle}
      onSaveCycle={handleSaveCycle}
      saveMessage={storedState.message}
    />
  )
}
