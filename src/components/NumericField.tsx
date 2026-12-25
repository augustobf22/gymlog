import { clamp } from '../lib/format'

export function EditableNumber({
  label,
  value,
  min,
  max,
  step,
  onChange,
  className,
  disabled,
  readOnly = false,
}: {
  label: string
  value: number
  min: number
  max: number
  step: number
  onChange: (value: number) => void
  className: string
  disabled: boolean
  /** Mostra o valor sem abrir o teclado: só os botões − e + alteram. */
  readOnly?: boolean
}) {
  return (
    <input
      className={className}
      type="number"
      inputMode={readOnly ? 'none' : 'numeric'}
      aria-label={label}
      min={min}
      max={max}
      step={step}
      value={value}
      disabled={disabled}
      readOnly={readOnly}
      onFocus={(event) => event.currentTarget.select()}
      onChange={(event) => {
        if (event.target.value === '') return
        const next = Number(event.target.value)
        if (Number.isFinite(next)) onChange(clamp(next, min, max))
      }}
      onBlur={(event) => {
        if (readOnly) return
        const next = Number(event.currentTarget.value)
        if (Number.isFinite(next)) onChange(clamp(next, min, max))
      }}
    />
  )
}

export function NumericField({
  label,
  value,
  unit,
  min = 0,
  max = 999,
  step = 1,
  onChange,
  disabled = false,
  stepperOnly = false,
}: {
  label: string
  value: number
  unit: string
  min?: number
  max?: number
  step?: number
  onChange: (value: number) => void
  disabled?: boolean
  /** Para valores que redimensionam listas: evita estados intermediários ao digitar. */
  stepperOnly?: boolean
}) {
  if (stepperOnly) {
    return (
      <div className="stepper-field">
        <span className="stepper-field-label">{label}</span>
        <div className="stepper-card" role="group" aria-label={`${label} ajustável`}>
          <button
            type="button"
            aria-label={`Diminuir ${label}`}
            disabled={disabled || value <= min}
            onClick={() => onChange(clamp(value - step, min, max))}
          >
            −
          </button>
          <output aria-label={label}>{value}</output>
          <button
            type="button"
            aria-label={`Aumentar ${label}`}
            disabled={disabled || value >= max}
            onClick={() => onChange(clamp(value + step, min, max))}
          >
            +
          </button>
        </div>
        <small>{unit}</small>
      </div>
    )
  }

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
            readOnly={stepperOnly}
          />
          <span className="numeric-unit">{unit}</span>
        </div>

        <div className="stepper" aria-label={`Ajustar ${label}`}>
          <button
            type="button"
            aria-label={`Diminuir ${label}`}
            disabled={disabled || value <= min}
            onClick={() => onChange(clamp(value - step, min, max))}
          >
            −
          </button>
          <button
            type="button"
            aria-label={`Aumentar ${label}`}
            disabled={disabled || value >= max}
            onClick={() => onChange(clamp(value + step, min, max))}
          >
            +
          </button>
        </div>
      </div>
    </div>
  )
}

export function TemplateCell({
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
