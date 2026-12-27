import { createContext, useContext } from 'react'

export const NewYearThemeContext = createContext(false)

export function useNewYearTheme(): boolean {
  return useContext(NewYearThemeContext)
}
