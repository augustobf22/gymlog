import menuIcon from '../assets/figma/menu.svg'
import activityIcon from '../assets/figma/activity.svg'
import { useOpenMenu } from './MenuContext'

export function TopNav() {
  const openMenu = useOpenMenu()
  return (
    <div className="top-nav">
      <button type="button" className="icon-button menu-button" aria-label="Abrir menu" onClick={openMenu}>
        <img src={menuIcon} alt="" aria-hidden="true" />
      </button>
      <span className="brand">GymLog</span>
      <button type="button" className="icon-button accent" aria-label="Atividade">
        <img src={activityIcon} alt="" aria-hidden="true" />
      </button>
    </div>
  )
}
