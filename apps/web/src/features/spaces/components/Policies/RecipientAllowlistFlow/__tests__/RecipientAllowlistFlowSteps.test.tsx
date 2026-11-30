import { faker } from '@faker-js/faker'
import type { Balances, Erc20Token } from '@safe-global/store/gateway/AUTO_GENERATED/balances'
import type {
  ActivePolicyDto,
  PendingImmediateGuardPoliciesDto,
} from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import { shortenAddress } from '@safe-global/utils/utils/formatters'
import {
  RECIPIENT_FALLBACK_NAME,
  RECIPIENTS_SEARCH_PLACEHOLDER,
  TOKENS_SEARCH_PLACEHOLDER,
} from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'
import useWallet from '@/hooks/wallets/useWallet'
import { balanceBuilder, erc20TokenBuilder } from '@/tests/builders/balances'
import { fakerChecksummedAddress, renderWithUserEvent, screen, waitFor, within } from '@/tests/test-utils'
import { mockErc20TransferDto, mockSpendingLimitDto } from '../../mocks/activePolicies'
import {
  buildAllowlistWorkspace,
  erc20TransferConfiguration,
  serveAllowlistRpc,
  serveAllowlistWorkspace,
  signedInState,
  type AllowlistWorkspace,
} from '../../mocks/allowlistWorkspace'
import RecipientAllowlistFlow from '..'

// The connected wallet comes from web3-onboard, which has no network equivalent.
jest.mock('@/hooks/wallets/useWallet', () => ({
  __esModule: true,
  default: jest.fn(),
  useSigner: () => null,
  useWalletContext: () => null,
}))

// Each test drives the whole Create step against the network mocks, which takes a few seconds.
jest.setTimeout(30_000)

const heldBalances = (token: Erc20Token): Balances => ({
  fiatTotal: '0',
  items: [balanceBuilder().with({ tokenInfo: token }).build()],
})

const spendingLimitOn = (workspace: AllowlistWorkspace, token: Erc20Token, spender: string): ActivePolicyDto =>
  mockSpendingLimitDto({
    safe: { chainId: workspace.safe.chainId, address: workspace.safe.address.value },
    data: {
      module: fakerChecksummedAddress(),
      spenders: [
        {
          spender,
          isActive: true,
          allowances: [
            {
              tokenAddress: token.address,
              tokenMetadata: { ...token, trusted: true },
              amount: '500000000',
              spent: '0',
              resetPeriodMinutes: 1_440,
              resetsAtMinute: null,
              resetBoundaryIsExact: true,
              isDelegateActive: true,
              createdAt: Math.floor(faker.date.past().getTime() / 1000),
              updatedAt: Math.floor(faker.date.past().getTime() / 1000),
            },
          ],
        },
      ],
    },
  })

const liveAllowlistOn = (workspace: AllowlistWorkspace, token: Erc20Token, recipients: string[]): ActivePolicyDto => {
  const dto = mockErc20TransferDto()
  return {
    ...dto,
    safe: { chainId: workspace.safe.chainId, address: workspace.safe.address.value },
    enforcement:
      dto.enforcement.via === 'guard'
        ? { ...dto.enforcement, access: { ...dto.enforcement.access, target: token.address } }
        : dto.enforcement,
    data: {
      tokenAddress: token.address,
      tokenMetadata: { ...token, trusted: true },
      recipients: recipients.map((account) => ({ account, permission: 'ALWAYS' as const })),
    },
  }
}

const queuedSetupOn = (
  { safe, guardAddress }: AllowlistWorkspace,
  token: Erc20Token,
): PendingImmediateGuardPoliciesDto & { kind: 'immediate-guard-policies' } => ({
  kind: 'immediate-guard-policies',
  status: 'in-signing',
  safe: { chainId: safe.chainId, address: safe.address.value },
  guard: guardAddress,
  configurations: [erc20TransferConfiguration(token.address, [fakerChecksummedAddress()])],
  transaction: {
    safeTxHash: faker.string.hexadecimal({ length: 64, casing: 'lower' }),
    nonce: safe.nonce,
    confirmations: 1,
    confirmationsRequired: safe.threshold,
    proposedAt: Math.floor(Date.now() / 1_000),
    proposer: null,
  },
})

const renderFlow = (workspace: AllowlistWorkspace) => {
  window.history.replaceState(null, '', `/spaces/policies?spaceId=${workspace.spaceId}`)
  return renderWithUserEvent(<RecipientAllowlistFlow />, {
    initialReduxState: signedInState(),
    routerProps: { query: { spaceId: workspace.spaceId } },
  })
}

const stepTitle = () => screen.getByTestId('modal-title')

const enabledField = (name: string) =>
  waitFor(
    () => {
      const field = screen.getByRole('combobox', { name })
      expect(field).toBeEnabled()
      return field
    },
    { timeout: 10_000 },
  )

const fillCreateStep = async ({ user }: ReturnType<typeof renderFlow>) => {
  await user.click(await screen.findByTestId('safe-account-selector'))
  await user.click(await screen.findByRole('option'))
  await user.click(await enabledField(TOKENS_SEARCH_PLACEHOLDER))
  await user.click(await screen.findByRole('option', { name: /USDC/ }, { timeout: 10_000 }))
  await user.click(await enabledField(RECIPIENTS_SEARCH_PLACEHOLDER))
  await user.paste(fakerChecksummedAddress())
  await user.click(await screen.findByRole('option', { name: new RegExp(RECIPIENT_FALLBACK_NAME) }))

  const next = screen.getByTestId('next-btn')
  await waitFor(() => expect(next).toBeEnabled())
  await user.click(next)
}

describe('RecipientAllowlistFlow steps', () => {
  let workspace: AllowlistWorkspace
  let token: Erc20Token

  beforeEach(() => {
    workspace = buildAllowlistWorkspace()
    token = erc20TokenBuilder().with({ decimals: 6, symbol: 'USDC' }).build()
    jest.mocked(useWallet).mockReturnValue(workspace.wallet)
    serveAllowlistRpc(workspace)
  })

  it('should, when the Safe has a spending limit, suggest its token first in the token search with a mark', async () => {
    const limited = erc20TokenBuilder().with({ decimals: 18, symbol: 'DAI' }).build()
    serveAllowlistWorkspace(workspace, {
      balances: heldBalances(token),
      active: [spendingLimitOn(workspace, limited, fakerChecksummedAddress())],
    })
    const { user } = renderFlow(workspace)

    await user.click(await screen.findByTestId('safe-account-selector'))
    await user.click(await screen.findByRole('option'))
    await user.click(await enabledField(TOKENS_SEARCH_PLACEHOLDER))

    await waitFor(() => expect(screen.getAllByRole('option')[0]).toHaveTextContent('DAI'), { timeout: 10_000 })
    expect(within(screen.getAllByRole('option')[0]).getByTestId('spending-limit-token-mark')).toBeInTheDocument()
    expect(screen.getByText('In spending limits')).toBeInTheDocument()
  })

  it('should, when the Safe has a spending limit on a token left out, go from the form straight to the review', async () => {
    const leftOut = erc20TokenBuilder().with({ decimals: 6, symbol: 'DAI' }).build()
    serveAllowlistWorkspace(workspace, {
      balances: heldBalances(token),
      active: [spendingLimitOn(workspace, leftOut, fakerChecksummedAddress())],
    })
    const view = renderFlow(workspace)

    await fillCreateStep(view)

    await waitFor(() => expect(stepTitle()).toHaveTextContent('Confirm policy'))
  })

  it('goes straight to the review when the Safe has no spending limit, and Back returns to the form', async () => {
    serveAllowlistWorkspace(workspace, { balances: heldBalances(token) })
    const view = renderFlow(workspace)

    await fillCreateStep(view)

    await waitFor(() => expect(stepTitle()).toHaveTextContent('Confirm policy'))

    await view.user.click(screen.getByTestId('modal-back-btn'))

    expect(await screen.findByTestId('recipient-allowlist-create-step')).toBeInTheDocument()
    expect(stepTitle()).toHaveTextContent('Create new policy')
  })

  it('should, when the Safe picked already has a live allowlist, fill in its tokens and recipients and edit it', async () => {
    const recipient = fakerChecksummedAddress()
    serveAllowlistWorkspace(workspace, {
      balances: heldBalances(token),
      active: [liveAllowlistOn(workspace, token, [recipient])],
    })
    const { user } = renderFlow(workspace)

    await user.click(await screen.findByTestId('safe-account-selector'))
    await user.click(await screen.findByRole('option'))

    const card = within(await screen.findByTestId('allowlist-token-card', {}, { timeout: 10_000 }))
    expect(stepTitle()).toHaveTextContent('Edit policy')
    expect(card.getByRole('button', { name: 'Allow USDC' })).toHaveAttribute('aria-pressed', 'true')
    expect(card.getByRole('button', { name: `Allow ${shortenAddress(recipient)}` })).toBeInTheDocument()
    expect(await screen.findByTestId('safe-account-readonly', {}, { timeout: 10_000 })).toBeInTheDocument()
  })

  it('should, when a Safe has an allowlist waiting to be set up, list it as not selectable and say why', async () => {
    serveAllowlistWorkspace(workspace, { balances: heldBalances(token), pending: [queuedSetupOn(workspace, token)] })
    const { user } = renderFlow(workspace)

    await user.click(await screen.findByTestId('safe-account-selector'))
    const option = await screen.findByRole('option')
    await waitFor(() => expect(option).toHaveAttribute('aria-disabled', 'true'), { timeout: 10_000 })
    await user.hover(option)

    expect(
      await screen.findByText('This Safe account already has an allowlist waiting to be set up'),
    ).toBeInTheDocument()
  })
})
