import { useCloseRequest } from '../hooks/useCloseRequest'
import type { ThemePreference } from '../state/theme'

export type MenuItem = { id: string; label: string; hint: string }

/** Menu lateral aberto pelo botão hambúrguer. */
export function MenuDrawer({
  items,
  themePreference,
  onThemeChange,
  onSelect,
  onClose,
}: {
  items: MenuItem[]
  themePreference: ThemePreference
  onThemeChange: (preference: ThemePreference) => void
  onSelect: (id: string) => void
  onClose: () => void
}) {
  useCloseRequest(onClose)

  return (
    <div className="drawer-overlay" role="presentation" onClick={onClose}>
      <nav className="drawer" aria-label="Menu" onClick={(event) => event.stopPropagation()}>
        <header>
          <strong>GymLog</strong>
          <button type="button" className="sheet-close" onClick={onClose} aria-label="Fechar menu">
            ×
          </button>
        </header>
        <ul>
          {items.map((item) => (
            <li key={item.id}>
              <button type="button" onClick={() => onSelect(item.id)}>
                <strong>{item.label}</strong>
                <small>{item.hint}</small>
              </button>
            </li>
          ))}
        </ul>
        <div className="drawer-theme" role="group" aria-label="Tema">
          <span>Tema</span>
          <div className="metric-toggle three">
            {(
              [
                ['system', 'Automático'],
                ['light', 'Claro'],
                ['dark', 'Escuro'],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={themePreference === value}
                onClick={() => onThemeChange(value)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </nav>
    </div>
  )
}
