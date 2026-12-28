import { createContext, useContext } from 'react'

export type Env = { webgl: boolean; reduced: boolean; still: { src: string; local: boolean; width: number } }
export const EnvContext = createContext<Env>({ webgl: true, reduced: false, still: { src: '', local: false, width: 0 } })
export const useEnv = () => useContext(EnvContext)
