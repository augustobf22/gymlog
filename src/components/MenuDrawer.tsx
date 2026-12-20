import { useEffect } from 'react'

export type MenuItem = { id: string; label: string; hint: string }

/** Menu lateral aberto pelo botão hambúrguer. */
export function MenuDrawer({
  items,
  onSelect,
  onClose,
}: {
  items: MenuItem[]
  onSelect: (id: string) => void
  onClose: () => void
}) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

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
      </nav>
    </div>
  )
}
