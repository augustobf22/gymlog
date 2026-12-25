import { replaceAt, resizeSeries, type Prescription } from '../domain'
import { clamp } from '../lib/format'
import { NumericField, TemplateCell } from './NumericField'

const MAX_SERIES = 8

/**
 * Edita a prescrição de uma semana: reps e reps em reserva por série, e o descanso.
 * O número de séries é o tamanho das listas (botões − e + ao lado do título).
 */
export function PrescriptionFields({
  prescription,
  onChange,
  labelPrefix,
}: {
  prescription: Prescription
  onChange: (prescription: Prescription) => void
  labelPrefix: string
}) {
  const seriesCount = prescription.reps.length

  const rangeOn = prescription.repsMax !== undefined

  const updateValue = (field: 'reps' | 'reserveReps', index: number, value: number) => {
    const next = clamp(value, 0, 30)
    const updated = { ...prescription, [field]: replaceAt(prescription[field], index, next) }
    // o limite superior nunca fica abaixo do inferior
    if (field === 'reps' && prescription.repsMax && prescription.repsMax[index] < next) {
      updated.repsMax = replaceAt(prescription.repsMax, index, next)
    }
    onChange(updated)
  }

  const updateMax = (index: number, value: number) => {
    if (!prescription.repsMax) return
    const next = clamp(value, prescription.reps[index], 30)
    onChange({ ...prescription, repsMax: replaceAt(prescription.repsMax, index, next) })
  }

  const setRange = (on: boolean) => {
    if (on) {
      onChange({
        ...prescription,
        repsMax: prescription.reps.map((reps) => Math.min(reps + 2, 30)),
      })
    } else {
      const { repsMax: _repsMax, ...fixed } = prescription
      void _repsMax
      onChange(fixed)
    }
  }

  const seriesActions = (what: string) => (
    <div className="template-series-actions">
      <button
        type="button"
        className="template-add-series"
        aria-label={`Remover série (${labelPrefix}, ${what})`}
        disabled={seriesCount <= 1}
        onClick={() => onChange(resizeSeries(prescription, seriesCount - 1))}
      >
        −
      </button>
      <button
        type="button"
        className="template-add-series"
        aria-label={`Adicionar série (${labelPrefix}, ${what})`}
        disabled={seriesCount >= MAX_SERIES}
        onClick={() => onChange(resizeSeries(prescription, seriesCount + 1))}
      >
        +
      </button>
    </div>
  )

  return (
    <div className="template-card prescription-fields">
      <div className="template-section">
        <div className="template-row-header">
          <span>{rangeOn ? 'Reps mínimas por série' : 'Reps por série'}</span>
          {seriesActions('reps')}
        </div>
        <div className="template-row-cells">
          {prescription.reps.map((value, index) => (
            <TemplateCell
              key={`reps-${index}`}
              label={`${labelPrefix}, ${rangeOn ? 'reps mínimas' : 'reps'} da série ${index + 1}`}
              value={value}
              unit="reps"
              onChange={(next) => updateValue('reps', index, next)}
            />
          ))}
        </div>
      </div>

      <div className="segmented" role="group" aria-label={`Tipo de meta de reps (${labelPrefix})`}>
        <button type="button" aria-pressed={!rangeOn} onClick={() => setRange(false)}>
          Reps fixas
        </button>
        <button type="button" aria-pressed={rangeOn} onClick={() => setRange(true)}>
          Faixa de reps
        </button>
      </div>

      {prescription.repsMax && (
        <div className="template-section">
          <div className="template-row-header">
            <span>Reps máximas por série</span>
          </div>
          <div className="template-row-cells">
            {prescription.repsMax.map((value, index) => (
              <TemplateCell
                key={`repsmax-${index}`}
                label={`${labelPrefix}, reps máximas da série ${index + 1}`}
                value={value}
                unit="reps"
                onChange={(next) => updateMax(index, next)}
              />
            ))}
          </div>
        </div>
      )}

      <div className="template-section">
        <div className="template-row-header">
          <span>Reps em reserva por série</span>
          {seriesActions('reps em reserva')}
        </div>
        <div className="template-row-cells">
          {prescription.reserveReps.map((value, index) => (
            <TemplateCell
              key={`reserve-${index}`}
              label={`${labelPrefix}, reps em reserva da série ${index + 1}`}
              value={value}
              unit="reps"
              onChange={(next) => updateValue('reserveReps', index, next)}
            />
          ))}
        </div>
      </div>

      <div className="template-field">
        <NumericField
          label="Descanso"
          value={prescription.restSeconds}
          unit="s"
          min={30}
          max={300}
          step={15}
          onChange={(restSeconds) => onChange({ ...prescription, restSeconds })}
        />
      </div>
    </div>
  )
}
