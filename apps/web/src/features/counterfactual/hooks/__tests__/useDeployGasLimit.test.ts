import type { MockedFunction } from 'vitest'
import useDeployGasLimit from '../useDeployGasLimit'
import type { ConnectedWallet } from '@/hooks/wallets/useOnboard'
import * as onboard from '@/hooks/wallets/useOnboard'
import * as useWallet from '@/hooks/wallets/useWallet'
import * as sdk from '@/services/tx/tx-sender/sdk'
import { safeTxBuilder } from '@/tests/builders/safeTx'
import * as protocolKit from '@safe-global/protocol-kit'
import type Safe from '@safe-global/protocol-kit'

import { renderHook } from '@/tests/test-utils'
import type { CompatibilityFallbackHandlerContractImplementationType } from '@safe-global/protocol-kit'
import { waitFor } from '@testing-library/react'
import type { OnboardAPI } from '@web3-onboard/core'
import { faker } from '@faker-js/faker'
import type * as SafeDeploymentsModule from '@safe-global/safe-deployments'

const safeDeploymentsAccessors = (await vi.importActual('@safe-global/safe-deployments/dist/accessors')) as Pick<
  typeof SafeDeploymentsModule,
  'getSimulateTxAccessorDeployment'
>

vi.mock('@safe-global/protocol-kit', async () => {
  const actual = await vi.importActual<typeof protocolKit>('@safe-global/protocol-kit')

  return {
    ...actual,
    estimateSafeDeploymentGas: vi.fn(actual.estimateSafeDeploymentGas),
    estimateTxBaseGas: vi.fn(actual.estimateTxBaseGas),
    estimateSafeTxGas: vi.fn(actual.estimateSafeTxGas),
    getCompatibilityFallbackHandlerContract: vi.fn(actual.getCompatibilityFallbackHandlerContract),
  }
})

describe('useDeployGasLimit hook', () => {
  beforeEach(() => {
    vi.resetAllMocks()

    vi.spyOn(useWallet, 'default').mockReturnValue({} as ConnectedWallet)
  })

  it('returns undefined in onboard is not initialized', () => {
    vi.spyOn(onboard, 'default').mockReturnValue(undefined)
    const { result } = renderHook(() => useDeployGasLimit())

    expect(result.current.gasLimit).toBeUndefined()
  })

  it('returns undefined in there is no wallet connected', () => {
    vi.spyOn(useWallet, 'default').mockReturnValue(null)
    const { result } = renderHook(() => useDeployGasLimit())

    expect(result.current.gasLimit).toBeUndefined()
  })

  it('returns safe deployment gas estimation', async () => {
    const mockGas = '100'
    const mockOnboard = {} as OnboardAPI
    vi.spyOn(onboard, 'default').mockReturnValue(mockOnboard)
    vi.spyOn(sdk, 'getSafeSDKWithSigner').mockImplementation(vi.fn())
    const mockEstimateSafeDeploymentGas = protocolKit.estimateSafeDeploymentGas as MockedFunction<
      typeof protocolKit.estimateSafeDeploymentGas
    >
    mockEstimateSafeDeploymentGas.mockResolvedValue(mockGas)

    const { result } = renderHook(() => useDeployGasLimit())

    await waitFor(() => {
      expect(mockEstimateSafeDeploymentGas).toHaveBeenCalled()
      expect(result.current.gasLimit?.safeDeploymentGas).toEqual(mockGas)
    })
  })

  it('does not estimate safeTxGas if there is no safeTx and returns 0 for them instead', async () => {
    const mockOnboard = {} as OnboardAPI
    vi.spyOn(onboard, 'default').mockReturnValue(mockOnboard)
    vi.spyOn(sdk, 'getSafeSDKWithSigner').mockImplementation(vi.fn())
    ;(
      protocolKit.estimateSafeDeploymentGas as MockedFunction<typeof protocolKit.estimateSafeDeploymentGas>
    ).mockResolvedValue('100')

    const mockEstimateTxBaseGas = protocolKit.estimateTxBaseGas as MockedFunction<typeof protocolKit.estimateTxBaseGas>
    const mockEstimateSafeTxGas = protocolKit.estimateSafeTxGas as MockedFunction<typeof protocolKit.estimateSafeTxGas>

    const { result } = renderHook(() => useDeployGasLimit())

    await waitFor(() => {
      expect(mockEstimateTxBaseGas).not.toHaveBeenCalled()
      expect(mockEstimateSafeTxGas).not.toHaveBeenCalled()
      expect(result.current.gasLimit?.safeTxGas).toEqual(0n)
    })
  })

  it('returns the totalFee', async () => {
    const mockOnboard = {} as OnboardAPI
    vi.spyOn(onboard, 'default').mockReturnValue(mockOnboard)
    vi.spyOn(sdk, 'getSafeSDKWithSigner').mockResolvedValue({
      getThreshold: vi.fn(),
      getNonce: vi.fn(),
      getSafeProvider: () => ({
        estimateGas: () => Promise.resolve('420000'),
        getSignerAddress: () => Promise.resolve(faker.finance.ethereumAddress()),
      }),
      getChainId: vi.fn(),
      getContractManager: () =>
        ({
          contractNetworks: {},
        }) as any,
      getContractVersion: () => '1.3.0',
      createSafeDeploymentTransaction: () =>
        Promise.resolve({
          to: faker.finance.ethereumAddress(),
          value: '0',
          data: '0x1234',
        }),
      getAddress: () => Promise.resolve(faker.finance.ethereumAddress()),
      createTransactionBatch: () =>
        Promise.resolve({
          to: faker.finance.ethereumAddress(),
          value: '0',
          data: '0x2345',
        }),
    } as unknown as Safe)
    ;(
      protocolKit.getCompatibilityFallbackHandlerContract as MockedFunction<
        typeof protocolKit.getCompatibilityFallbackHandlerContract
      >
    ).mockResolvedValue({
      encode: () => '0x3456',
    } as unknown as CompatibilityFallbackHandlerContractImplementationType)
    const getSimulateTxAccessorDeploymentSpy = vi
      .spyOn(safeDeploymentsAccessors, 'getSimulateTxAccessorDeployment')
      .mockReturnValue({
        defaultAddress: '0x3d4BA2E0884aa488718476ca2FB8Efc291A46199',
      } as unknown as ReturnType<typeof safeDeploymentsAccessors.getSimulateTxAccessorDeployment>)
    ;(
      protocolKit.estimateSafeDeploymentGas as MockedFunction<typeof protocolKit.estimateSafeDeploymentGas>
    ).mockResolvedValue('100')
    ;(protocolKit.estimateTxBaseGas as MockedFunction<typeof protocolKit.estimateTxBaseGas>).mockResolvedValue('21000')

    const safeTx = safeTxBuilder().build()
    const { result } = renderHook(() => useDeployGasLimit(safeTx))

    await waitFor(() => {
      expect(result.current.gasLimit?.totalGas).toEqual(420000n + 21000n - 20000n)
    })

    getSimulateTxAccessorDeploymentSpy.mockRestore()
  })
})
