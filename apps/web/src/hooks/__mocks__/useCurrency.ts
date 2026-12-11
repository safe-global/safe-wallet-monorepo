// Outside a Workspace: the user's own currency, read through whatever the test does with the store
import { useAppSelector } from '@/store'
import { selectCurrency } from '@/store/settingsSlice'
import type { WorkspaceCurrency } from '../useCurrency'

export const useWorkspaceCurrency = (): WorkspaceCurrency => ({ applies: false })

const useCurrency = (): string | undefined => useAppSelector(selectCurrency)

export default useCurrency
