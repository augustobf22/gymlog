import { createContext, useContext } from 'react'

/** Permite que o botão de menu de qualquer tela abra o menu lateral do App. */
export const MenuContext = createContext<() => void>(() => undefined)
export const useOpenMenu = () => useContext(MenuContext)
