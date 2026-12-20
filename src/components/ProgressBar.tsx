import type { MesocycleProgress, TrainingCycle } from '../domain'

/** Barra segmentada: um trecho por mesociclo, largura proporcional às semanas. */
export function ProgressBar({
  cycle,
  progress,
  activeMesocycleId,
}: {
  cycle: TrainingCycle
  progress: MesocycleProgress[]
  activeMesocycleId: string | null
}) {
  return (
    <div className="progress-bar" role="group" aria-label="Progresso do ciclo">
      {progress.map((item) => {
        const mesocycle = cycle.mesocycles.find((candidate) => candidate.id === item.mesocycleId)
        return (
          <div
            key={item.mesocycleId}
            className={`progress-segment${item.mesocycleId === activeMesocycleId ? ' current' : ''}`}
            style={{ flexGrow: Math.max(item.weeks, 1) }}
          >
            <div
              className="progress-track"
              role="progressbar"
              aria-label={mesocycle?.name ?? 'Mesociclo'}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(item.fraction * 100)}
            >
              <span style={{ width: `${item.fraction * 100}%` }} />
            </div>
            <small>{mesocycle?.name}</small>
          </div>
        )
      })}
    </div>
  )
}
