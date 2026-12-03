import { CurrencySection } from '@safe-global/views/features/spaces/components/SpaceSettings/CurrencySection'

import { useWorkspaceCurrency, type CurrencySettingsScenario } from './hooks/useWorkspaceCurrency'

export const WorkspaceCurrencyPrototype = (scenario: CurrencySettingsScenario) => (
  <CurrencySection {...useWorkspaceCurrency(scenario)} />
)
