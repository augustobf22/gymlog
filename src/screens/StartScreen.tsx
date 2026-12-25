import { Icon } from '../components/Icon'
import plusIcon from '../assets/figma/plus.svg'
import { cycleWeekCount, type TrainingCycle } from '../domain'
import { plural } from '../lib/format'
import { BottomNav, type NavTab } from '../components/BottomNav'
import { Screen } from '../components/Screen'

export function StartScreen({
  cycles,
  message,
  onCreate,
  onOpenCycle,
  onNavigate,
}: {
  cycles: TrainingCycle[]
  message: string | null
  onCreate: () => void
  onOpenCycle: (id: string) => void
  onNavigate: (tab: NavTab) => void
}) {
  return (
    <Screen
      contentClassName="start-empty-state"
      footer={<BottomNav active="plan" onSelect={onNavigate} />}
    >
      <section className="saved-cycles-section">
        <h2>Meus ciclos</h2>
        {cycles.length > 0 && (
          <div className="saved-cycles-list">
            {cycles.map((cycle) => (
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
                    {plural(cycle.mesocycles.length, 'mesociclo', 'mesociclos')} ·{' '}
                    {plural(cycleWeekCount(cycle), 'semana', 'semanas')}
                  </small>
                </span>
                <span className="saved-cycle-arrow" aria-hidden="true">
                  &gt;
                </span>
              </button>
            ))}
          </div>
        )}
      </section>

      <div className="start-screen">
        <button type="button" className="create-cycle-button" onClick={onCreate} aria-label="Criar ciclo">
          <span className="create-cycle-icon">
            <Icon src={plusIcon} tone="accent" />
          </span>
          <span>Criar ciclo</span>
        </button>
      </div>
      {message && (
        <p className="storage-message" role="alert">
          {message}
        </p>
      )}
    </Screen>
  )
}
