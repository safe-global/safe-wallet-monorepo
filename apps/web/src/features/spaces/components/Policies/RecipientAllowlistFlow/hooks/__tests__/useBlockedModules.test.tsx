import type { ReactNode } from 'react'
import { getAllowanceModuleDeployment } from '@safe-global/safe-modules-deployments'
import { SafeScopeContext } from '@safe-global/views/components/tx-flow/safe-scope/context'
import type { SafeScopeContextValue } from '@safe-global/views/components/tx-flow/safe-scope/types'
import { fakerChecksummedAddress, renderHook } from '@/tests/test-utils'
import { useRecoveryModules } from '@/features/recovery/public/hooks/useRecoveryModules'
import type { AllowlistTokens } from '../../utils/blockedModules'
import { useBlockedModules } from '../useBlockedModules'

jest.mock('@/features/recovery/public/hooks/useRecoveryModules', () => ({ useRecoveryModules: jest.fn() }))

const SEPOLIA = '11155111'
const RECOVERY_MODULE = fakerChecksummedAddress()
const OTHER_MODULE = fakerChecksummedAddress()
const SPENDING_LIMIT_MODULE = getAllowanceModuleDeployment({ version: '0.1.0' })?.networkAddresses[SEPOLIA] ?? ''

const mockRecoveryModules = jest.mocked(useRecoveryModules)

const recoveryRead = (result: Partial<ReturnType<typeof useRecoveryModules>>) =>
  mockRecoveryModules.mockReturnValue({ refetch: jest.fn(), ...result })

const [USDC, DAI] = ['USDC', 'DAI'].map((symbol) => ({
  address: fakerChecksummedAddress(),
  symbol,
  decimals: 6,
  logoUri: null,
}))
const NO_TOKENS: AllowlistTokens = { spendingLimitTokens: [], allowedTokens: [] }

const renderBlockedModules = (modules?: string[], tokens = NO_TOKENS) => {
  const safe = modules && { modules: modules.map((address) => ({ value: address })) }
  const value = { scope: { chainId: SEPOLIA, safe } } as unknown as SafeScopeContextValue
  const wrapper = ({ children }: { children: ReactNode }) => (
    <SafeScopeContext.Provider value={value}>{children}</SafeScopeContext.Provider>
  )
  return renderHook(() => useBlockedModules(tokens), { wrapper }).result.current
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

  it('returns no blocked modules until the Safe is loaded', () => {
    recoveryRead({ recoveryModules: [] })

    expect(renderBlockedModules(undefined).blockedModules).toBeUndefined()
  })

  it('names the spending limits of a setup whose token is not in the allowlist', () => {
    recoveryRead({ recoveryModules: [] })

    const { blockedModules } = renderBlockedModules([SPENDING_LIMIT_MODULE], {
      spendingLimitTokens: [USDC, DAI],
      allowedTokens: [USDC.address],
    })

    expect(blockedModules?.spendingLimitTokens).toEqual([DAI])
  })

  it('names only the spending limits in an edit, whose modules are blocked already', () => {
    recoveryRead({ recoveryModules: [] })

    const { blockedModules } = renderBlockedModules([RECOVERY_MODULE], {
      spendingLimitTokens: [USDC, DAI],
      allowedTokens: [USDC.address],
      previousTokens: [USDC.address, DAI.address],
    })

    expect(mockRecoveryModules).toHaveBeenLastCalledWith([])
    expect(blockedModules).toEqual({ hasRecovery: false, spendingLimitTokens: [DAI], otherModules: [] })
  })
})
