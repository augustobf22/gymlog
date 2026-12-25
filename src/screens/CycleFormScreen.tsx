import { Icon } from '../components/Icon'
import { useState } from 'react'
import checkIcon from '../assets/figma/check.svg'
import { BackLink, Screen } from '../components/Screen'

export function CycleFormScreen({
  onConfirm,
  onBack,
}: {
  onConfirm: (name: string) => void
  onBack: () => void
}) {
  const [name, setName] = useState('MAX')
  const canConfirm = name.trim().length > 0

  return (
    <Screen contentClassName="create-transition">
      <BackLink label="Meus ciclos" onClick={onBack} />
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
              value={name}
              placeholder="Meu ciclo"
              onChange={(event) => setName(event.target.value)}
              aria-label="Nome do ciclo"
              autoFocus
              onKeyDown={(event) => {
                if (event.key === 'Enter' && canConfirm) onConfirm(name.trim())
              }}
            />
            <button
              type="button"
              className="confirm-icon-button"
              aria-label="Confirmar nome do ciclo"
              onClick={() => onConfirm(name.trim())}
              disabled={!canConfirm}
            >
              <Icon src={checkIcon} tone="on-accent" />
            </button>
          </div>
        </div>
      </div>
    </Screen>
  )
}
