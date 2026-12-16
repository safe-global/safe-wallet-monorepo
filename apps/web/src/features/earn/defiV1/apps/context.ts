import { createContext } from 'react'
import type { SafeApp } from '@safe-global/store/gateway/AUTO_GENERATED/safe-apps'

export type AppsView = 'table' | 'grid'

export type AppsV1Config = { view: AppsView; customApps?: SafeApp[]; noSafe?: boolean }

/** Only the DES-201 Apps prototype story provides this; without it the Apps page renders as in production. */
export const AppsV1Context = createContext<AppsV1Config | null>(null)
