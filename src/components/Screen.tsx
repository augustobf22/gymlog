import type { ReactNode } from 'react'
import arrowLeftIcon from '../assets/figma/arrow-left.svg'
import { TopNav } from './TopNav'

/** Moldura comum das telas: barra superior, indicador e área de conteúdo. */
export function Screen({
  children,
  className = 'cycle-empty-screen',
  contentClassName = 'cycle-empty-content',
  footer,
}: {
  children: ReactNode
  className?: string
  contentClassName?: string
  /** Barra fixa no rodapé (navegação ou ação principal). */
  footer?: ReactNode
}) {
  return (
    <div className="app-shell">
      <div className={`cycle-screen ${className}`}>
        <header className="header-block">
          <TopNav />
        </header>
        <div className="screen-indicator" aria-hidden="true">
          <span />
        </div>
        <main className={`content-block ${contentClassName}`}>{children}</main>
        {footer}
      </div>
    </div>
  )
}

export function BackLink({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" className="back-link" onClick={onClick} aria-label={`Voltar para ${label}`}>
      <img src={arrowLeftIcon} alt="" aria-hidden="true" />
      <span>{label}</span>
    </button>
  )
}
