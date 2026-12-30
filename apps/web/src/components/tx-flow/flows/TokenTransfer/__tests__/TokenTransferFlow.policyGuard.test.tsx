import { useEffect, useState } from 'react'
import { AbiCoder, dataSlice, Interface, parseEther } from 'ethers'
import { http, HttpResponse } from 'msw'
import type { MetaTransactionData } from '@safe-global/types-kit'
import type { UserEvent } from '@testing-library/user-event'
import { FEATURES } from '@safe-global/utils/utils/chains'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import type { TokenTransferParams } from '@safe-global/views/components/tx-flow/flows/TokenTransfer/types'
import type Safe from '@safe-global/protocol-kit'
import {
  act,
  advanceClock,
  fakerChecksummedAddress,
  fireEvent,
  renderOnFakeClock,
  screen,
  within,
} from '@/tests/test-utils'
import { setSafeSDK } from '@/hooks/coreSDK/safeCoreSDK'
import { balanceBuilder, erc20TokenBuilder, nativeTokenBuilder } from '@/tests/builders/balances'
import { extendedSafeInfoBuilder } from '@/tests/builders/safe'
import { safeTxBuilder, safeTxDataBuilder } from '@/tests/builders/safeTx'
import { server } from '@/tests/server'
import { GATEWAY_URL } from '@/config/gateway'
import * as chainHooks from '@/hooks/useChains'
import * as web3ReadOnly from '@/hooks/wallets/web3ReadOnly'
import * as trustedTokenBalances from '@/hooks/loadables/useTrustedTokenBalances'
import * as sharedTxHooks from '@/components/tx/shared/hooks'
import * as permissions from '@/permissions/hooks/useHasPermission'
import { Permission } from '@/permissions/config'
import * as walletHook from '@/hooks/wallets/useWallet'
import * as spendingLimitsHook from '@/features/spending-limits/public/hooks/useSpendingLimits'
import { connectedWalletBuilder } from '@/tests/builders/wallet'
import { spendingLimitStateBuilder } from '@/tests/builders/spendingLimits'
import * as txSender from '@/services/tx/tx-sender/create'
import * as safeProAccess from '@/features/spaces/public/hooks/useSafeProAccess'
import * as moduleGuardHook from '@/features/policy-guard/public/hooks/useModuleGuard'
import { getPolicyGuardAddress } from '@/features/policy-guard/public/services/policyEngineDeployments'
import TokenTransferFlow from '..'

jest.mock('@/components/tx/ReviewTransactionV2', () => ({ __esModule: true, default: () => null }))
jest.mock('@/features/ledger/public/components/LedgerHashComparison', () => ({ __esModule: true, default: () => null }))

const SEPOLIA = '11155111'
const POLICY_GUARD = getPolicyGuardAddress(SEPOLIA) ?? ''
const PASS = 'This Safe account can send ETH to this address.'
const REFUSAL = 'Not on the recipient allowlist'
const GUARD_PAUSE_MS = 500
const CHECK_TIMEOUT_MS = 5_000

const eth = balanceBuilder()
  .with({
    balance: parseEther('10').toString(),
    tokenInfo: nativeTokenBuilder().with({ address: ZERO_ADDRESS }).build(),
  })
  .build()
const usdc = balanceBuilder()
  .with({ balance: '10000000', tokenInfo: erc20TokenBuilder().with({ name: 'USD Coin', decimals: 6 }).build() })
  .build()
const balances = { fiatTotal: '0', items: [eth, usdc] }

const allowed: TokenTransferParams = { recipient: fakerChecksummedAddress(), tokenAddress: ZERO_ADDRESS, amount: '1' }
const notAllowed: TokenTransferParams = { ...allowed, recipient: fakerChecksummedAddress() }

const refusedByAllowlist = {
  code: 'CALL_EXCEPTION',
  data: new Interface(['error AccessDenied(address policy)']).encodeErrorResult('AccessDenied', [
    fakerChecksummedAddress(),
  ]),
}

const RPC_FAILURE = Object.assign(new Error('Too Many Requests'), {
  code: 'SERVER_ERROR',
  response: { statusCode: 429 },
})

const guardAllowingOnly = ({ recipient }: TokenTransferParams) => ({
  call: async ({ data }: { data: string }) => {
    const [target] = AbiCoder.defaultAbiCoder().decode(['address'], dataSlice(data, 4))
    if (target === recipient) {
      return '0x'
    }
    throw refusedByAllowlist
  },
})

const builtTx = ([call]: MetaTransactionData[]) =>
  safeTxBuilder()
    .with({
      data: safeTxDataBuilder()
        .with({
          ...call,
          operation: 0,
          safeTxGas: '0',
          baseGas: '0',
          gasPrice: '0',
          gasToken: ZERO_ADDRESS,
          refundReceiver: ZERO_ADDRESS,
        })
        .build(),
    })
    .build()

const serveUnrelatedChecks = () =>
  server.use(
    http.get(
      `${GATEWAY_URL}/v1/chains/:chainId/security/:safeAddress/recipient/:recipient`,
      () => new HttpResponse(null, { status: 404 }),
    ),
    http.get(`${GATEWAY_URL}/v2/chains/:chainId/delegates`, () =>
      HttpResponse.json({ count: 0, next: null, previous: null, results: [] }),
    ),
    http.post('https://ethereum.publicnode.com/', async ({ request }) => {
      const { id } = (await request.json()) as { id: number }
      return HttpResponse.json({ jsonrpc: '2.0', id, result: AbiCoder.defaultAbiCoder().encode(['bool'], [false]) })
    }),
  )

const mockSpendingLimitWallet = () => {
  const wallet = connectedWalletBuilder().build()
  const limit = spendingLimitStateBuilder()
    .with({ beneficiary: wallet.address, token: eth.tokenInfo, amount: eth.balance, spent: '0' })
    .build()
  jest
    .spyOn(permissions, 'useHasPermission')
    .mockImplementation((...[permission]) => permission === Permission.CreateSpendingLimitTransaction)
  jest.spyOn(walletHook, 'default').mockReturnValue(wallet)
  jest.spyOn(spendingLimitsHook, 'default').mockReturnValue({ spendingLimits: [limit], loading: false })
}

const mockModuleGuard = (moduleGuard: string | undefined) =>
  jest
    .spyOn(moduleGuardHook, 'useModuleGuard')
    .mockReturnValue({ isSupported: true, moduleGuard, isLoading: false, refetch: jest.fn() })

/** Every mount reads the module guard anew, which takes a second. */
const mockSlowModuleGuard = (moduleGuard: string) =>
  jest.spyOn(moduleGuardHook, 'useModuleGuard').mockImplementation(() => {
    const [isRead, setIsRead] = useState(false)
    useEffect(() => {
      const timer = setTimeout(() => setIsRead(true), 1_000)
      return () => clearTimeout(timer)
    }, [])
    return {
      isSupported: true,
      moduleGuard: isRead ? moduleGuard : undefined,
      isLoading: !isRead,
      refetch: jest.fn(),
    }
  })

const renderTransferFlow = (transfer: TokenTransferParams, transactionGuard = POLICY_GUARD) =>
  renderOnFakeClock(<TokenTransferFlow recipients={[transfer]} />, {
    initialReduxState: {
      safeInfo: {
        data: extendedSafeInfoBuilder()
          .with({ chainId: SEPOLIA, deployed: true, guard: { value: transactionGuard } })
          .build(),
        loading: false,
        loaded: true,
      },
    },
  })

/** Whether the text is on the page now or at any DOM change from now on, also one that a later change undid. */
const watchForText = (text: string) => {
  const hasText = (node: Node) => !!node.textContent?.includes(text)
  let isSeen = hasText(document.body)
  const check = (records: MutationRecord[]) => {
    isSeen ||=
      hasText(document.body) ||
      records.some((record) => !!record.oldValue?.includes(text) || [...record.addedNodes].some(hasText))
  }
  const observer = new MutationObserver(check)
  observer.observe(document.body, { subtree: true, childList: true, characterData: true, characterDataOldValue: true })
  return () => {
    check(observer.takeRecords())
    observer.disconnect()
    return isSeen
  }
}

const safeShield = () => within(screen.getByTestId('safe-shield-widget'))
const isPassShown = () => safeShield().queryByText(PASS) !== null
const findRefusal = () => safeShield().findByText(REFUSAL, undefined, { timeout: CHECK_TIMEOUT_MS })
const waitForChecks = () => advanceClock(GUARD_PAUSE_MS)
const next = (user: UserEvent) => user.click(screen.getByRole('button', { name: 'Next' }))
const back = (user: UserEvent) => user.click(screen.getByRole('button', { name: 'Back' }))

const typeAmount = (amount: string) => fireEvent.input(screen.getByLabelText('Amount'), { target: { value: amount } })

const changes = [
  {
    field: 'recipient',
    change: async () => {
      fireEvent.input(screen.getByLabelText('Recipient address', { exact: false }), {
        target: { value: fakerChecksummedAddress() },
      })
    },
  },
  {
    field: 'token',
    change: async (user: UserEvent) => {
      await user.click(within(screen.getByTestId('token-selector')).getByRole('combobox'))
      await user.click(await screen.findByRole('option', { name: /USD Coin/ }))
    },
  },
]

describe('TokenTransferFlow policy guard check', () => {
  beforeEach(() => {
    serveUnrelatedChecks()
    jest
      .spyOn(chainHooks, 'useHasFeature')
      .mockImplementation((feature) => feature === FEATURES.POLICY_RECIPIENT_ALLOWLIST)
    jest
      .spyOn(safeProAccess, 'useSafeProAccess')
      .mockReturnValue({ hasProFeatures: true, isSafePro: true, isLoading: false, spaceId: null })
    jest.spyOn(trustedTokenBalances, 'useTrustedTokenBalances').mockReturnValue([balances, undefined, false])
    jest.spyOn(sharedTxHooks, 'useRecommendedNonce').mockReturnValue(undefined)
    jest.spyOn(sharedTxHooks, 'useSafeTxGas').mockReturnValue(undefined)
    jest.spyOn(web3ReadOnly, 'useWeb3ReadOnly').mockReturnValue(guardAllowingOnly(allowed) as never)
    jest.spyOn(txSender, 'createMultiSendCallOnlyTx').mockImplementation(async (calls) => builtTx(calls))
    setSafeSDK({} as Safe)
  })

  afterEach(() => {
    act(() => setSafeSDK(undefined))
    jest.restoreAllMocks()
  })

  it.each(changes)(
    'should, when the user goes back and changes the $field, show the refusal on the form and never the earlier pass',
    async ({ change }) => {
      const { user } = renderTransferFlow(allowed)
      await waitForChecks()
      await next(user)
      await waitForChecks()
      await back(user)
      await waitForChecks()
      expect(isPassShown()).toBe(true)

      await change(user)
      const wasPassShown = watchForText(PASS)
      await findRefusal()

      expect(wasPassShown()).toBe(false)
    },
  )

  it.each(changes)(
    'should, when the user goes back, changes the $field and continues, show the refusal on the review and never the earlier pass',
    async ({ change }) => {
      const { user } = renderTransferFlow(allowed)
      await waitForChecks()
      await next(user)
      await waitForChecks()
      expect(isPassShown()).toBe(true)

      await back(user)
      await change(user)
      const wasPassShown = watchForText(PASS)
      await next(user)
      await findRefusal()

      expect(screen.getByRole('button', { name: 'Back' })).toBeInTheDocument()
      expect(wasPassShown()).toBe(false)
    },
  )

  it.each([
    ['on the allowlist, show the pass', allowed, PASS],
    ['not on the allowlist, show the refusal', notAllowed, REFUSAL],
  ])('should, when only a recipient is entered that is %s', async (_label, transfer, result) => {
    renderTransferFlow({ ...transfer, amount: '' })

    expect(await safeShield().findByText(result, undefined, { timeout: CHECK_TIMEOUT_MS })).toBeInTheDocument()
  })

  it('should, when the user enters the amount after the recipient, keep the pass on the form and show it on the review', async () => {
    const { user } = renderTransferFlow({ ...allowed, amount: '' })
    await waitForChecks()
    expect(isPassShown()).toBe(true)

    typeAmount('2')
    expect(isPassShown()).toBe(true)
    await waitForChecks()
    expect(isPassShown()).toBe(true)
    await next(user)
    await waitForChecks()

    expect(screen.getByRole('button', { name: 'Back' })).toBeInTheDocument()
    expect(isPassShown()).toBe(true)
  })

  it('should, when the RPC cannot check the allowlist, warn on the form', async () => {
    jest
      .spyOn(web3ReadOnly, 'useWeb3ReadOnly')
      .mockReturnValue({ call: jest.fn().mockRejectedValue(RPC_FAILURE) } as never)

    renderTransferFlow(allowed)

    expect(
      await safeShield().findByText('Recipient allowlist check failed', undefined, { timeout: CHECK_TIMEOUT_MS }),
    ).toBeInTheDocument()
  })

  it('should, when the draft of the transfer cannot be built, warn on the form and never claim passed checks', async () => {
    jest.spyOn(txSender, 'createMultiSendCallOnlyTx').mockRejectedValue(new Error('Build failed'))

    renderTransferFlow(notAllowed)
    const wasPassClaimed = watchForText('checks passed')

    expect(
      await safeShield().findByText('Recipient allowlist check failed', undefined, { timeout: CHECK_TIMEOUT_MS }),
    ).toBeInTheDocument()
    expect(wasPassClaimed()).toBe(false)
  })

  it('should, when a spending limit pays, the recipient changes and the user continues at once, show the refusal on the review and never the earlier pass', async () => {
    mockSpendingLimitWallet()
    mockModuleGuard(POLICY_GUARD)
    const { user } = renderTransferFlow(allowed)
    await waitForChecks()
    expect(isPassShown()).toBe(true)

    await changes[0].change(user)
    const wasPassShown = watchForText(PASS)
    await next(user)
    await findRefusal()

    expect(screen.getByRole('button', { name: 'Back' })).toBeInTheDocument()
    expect(wasPassShown()).toBe(false)
  })

  it('should, when the user continues before the module guard of a spending limit is read, show the refusal on the review', async () => {
    mockSpendingLimitWallet()
    mockSlowModuleGuard(POLICY_GUARD)
    const { user } = renderTransferFlow(notAllowed, ZERO_ADDRESS)
    await next(user)
    expect(safeShield().getByTestId('safe-shield-status')).toHaveTextContent('Analyzing...')

    expect(await findRefusal()).toBeInTheDocument()
  })

  it.each([
    ['both guards are the policy guard', POLICY_GUARD],
    ['only the module guard is the policy guard', ZERO_ADDRESS],
  ])(
    'should, when a spending limit pays a recipient that is not on the allowlist and %s, show the refusal on the form and the review',
    async (_label, transactionGuard) => {
      mockSpendingLimitWallet()
      mockModuleGuard(POLICY_GUARD)
      const { user } = renderTransferFlow(notAllowed, transactionGuard)
      await findRefusal()

      await next(user)
      await waitForChecks()

      expect(screen.getByRole('button', { name: 'Back' })).toBeInTheDocument()
      expect(await findRefusal()).toBeInTheDocument()
    },
  )

  it('should, when a spending limit pays a recipient that is not on the allowlist and only the transaction guard is the policy guard, never show the refusal', async () => {
    mockSpendingLimitWallet()
    mockModuleGuard(undefined)
    const { user } = renderTransferFlow(notAllowed)
    const wasRefusalShown = watchForText(REFUSAL)
    await waitForChecks()

    await next(user)
    await waitForChecks()

    expect(screen.getByRole('button', { name: 'Back' })).toBeInTheDocument()
    expect(wasRefusalShown()).toBe(false)
  })
})
