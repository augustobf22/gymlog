export type NavTab = 'home' | 'plan'

/** Navegação principal: Hoje (executar) e Plano (montar). */
export function BottomNav({ active, onSelect }: { active: NavTab; onSelect: (tab: NavTab) => void }) {
  const tabs: { id: NavTab; label: string }[] = [
    { id: 'home', label: 'Hoje' },
    { id: 'plan', label: 'Plano' },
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
          {tab.label}
        </button>
      ))}
    </nav>
  )
}
