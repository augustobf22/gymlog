import calendarIcon from '../assets/icons/calendar.svg'
import homeIcon from '../assets/icons/home.svg'
import { Icon } from './Icon'

export type NavTab = 'home' | 'plan'

/** Navegação principal: Hoje (executar) e Plano (montar). */
export function BottomNav({ active, onSelect }: { active: NavTab; onSelect: (tab: NavTab) => void }) {
  const tabs: { id: NavTab; label: string; icon: string }[] = [
    { id: 'home', label: 'Hoje', icon: homeIcon },
    { id: 'plan', label: 'Plano', icon: calendarIcon },
  ]
  return (
    <nav className="bottom-nav" aria-label="Navegação principal">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          className={tab.id === active ? 'active' : ''}
          aria-current={tab.id === active ? 'page' : undefined}
          onClick={() => onSelect(tab.id)}
        >
          <Icon src={tab.icon} tone="text" className="nav-icon" />
          <span>{tab.label}</span>
        </button>
      ))}
    </nav>
  )
}
