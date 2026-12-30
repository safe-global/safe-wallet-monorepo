import type { ReactNode } from 'react'
import { getAllowanceModuleDeployment } from '@safe-global/safe-modules-deployments'
import { SafeScopeContext } from '@safe-global/views/components/tx-flow/safe-scope/context'
import type { SafeScopeContextValue } from '@safe-global/views/components/tx-flow/safe-scope/types'
import { EditModeProvider } from '@safe-global/views/features/spaces/components/Policies/SpendingLimitFlow/EditFlow/EditModeContext'
import { fakerChecksummedAddress, renderHook } from '@/tests/test-utils'
import { useRecoveryModules } from '@/features/recovery/public/hooks/useRecoveryModules'
import { useBlockedModules } from '../useBlockedModules'

jest.mock('@/features/recovery/public/hooks/useRecoveryModules', () => ({ useRecoveryModules: jest.fn() }))

const SEPOLIA = '11155111'
const RECOVERY_MODULE = fakerChecksummedAddress()
const OTHER_MODULE = fakerChecksummedAddress()
const SPENDING_LIMIT_MODULE = getAllowanceModuleDeployment({ version: '0.1.0' })?.networkAddresses[SEPOLIA] ?? ''

const mockRecoveryModules = jest.mocked(useRecoveryModules)

const recoveryRead = (result: Partial<ReturnType<typeof useRecoveryModules>>) =>
  mockRecoveryModules.mockReturnValue({ refetch: jest.fn(), ...result })

const renderBlockedModules = (modules: string[], { isEditMode = false }: { isEditMode?: boolean } = {}) => {
  const value = {
    scope: { chainId: SEPOLIA, safe: { modules: modules.map((address) => ({ value: address })) } },
  } as unknown as SafeScopeContextValue
  const wrapper = ({ children }: { children: ReactNode }) => (
    <SafeScopeContext.Provider value={value}>
      {isEditMode ? <EditModeProvider>{children}</EditModeProvider> : children}
    </SafeScopeContext.Provider>
  )
  const tokens: [] = []
  return renderHook(() => useBlockedModules(tokens, tokens), { wrapper }).result.current
}

describe('useBlockedModules', () => {
  beforeEach(() => jest.clearAllMocks())

  it('tells the recovery module from the other modules', () => {
    recoveryRead({ recoveryModules: [RECOVERY_MODULE.toLowerCase()] })

    const { blockedModules } = renderBlockedModules([RECOVERY_MODULE, OTHER_MODULE])

    expect(blockedModules).toEqual({
      hasRecovery: true,
      spendingLimitTokens: [],
      otherModules: [{ value: OTHER_MODULE }],
    })
  })

  it('leaves out the spending limit module, whose limits are checked by token', () => {
    recoveryRead({ recoveryModules: [] })

    const { blockedModules } = renderBlockedModules([SPENDING_LIMIT_MODULE])

    expect(blockedModules?.otherModules).toEqual([])
    expect(mockRecoveryModules).toHaveBeenLastCalledWith([])
  })

  it('returns no blocked modules until the recovery module is read', () => {
    recoveryRead({})

    expect(renderBlockedModules([OTHER_MODULE]).blockedModules).toBeUndefined()
  })

  it('reports a failed read', () => {
    recoveryRead({ error: new Error('RPC is down') })

    const { blockedModules, isError } = renderBlockedModules([OTHER_MODULE])

    expect(isError).toBe(true)
    expect(blockedModules).toBeUndefined()
  })

  it('has nothing to tell in an edit, whose modules are blocked already', () => {
    recoveryRead({ recoveryModules: [] })

    renderBlockedModules([RECOVERY_MODULE], { isEditMode: true })

    expect(mockRecoveryModules).toHaveBeenLastCalledWith([])
  })
})
