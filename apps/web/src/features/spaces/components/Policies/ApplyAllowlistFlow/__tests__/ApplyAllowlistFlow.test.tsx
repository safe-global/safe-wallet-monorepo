import { faker } from '@faker-js/faker'
import { http, HttpResponse } from 'msw'
import type { PreviewTransactionDto } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import { GATEWAY_URL } from '@/config/gateway'
import useWallet from '@/hooks/wallets/useWallet'
import { server } from '@/tests/server'
import { fakerChecksummedAddress, render, screen, waitFor } from '@/tests/test-utils'
import {
  APPLY_REMOVAL_REVIEW_STEP_TITLE,
  APPLY_REMOVAL_SUMMARY_TITLE,
  APPLY_REVIEW_STEP_TITLE,
  APPLY_SUMMARY_TITLE,
} from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'
import { buildAllowlistRemovalConfigurations } from '@/features/policy-guard/public/services/allowlistConfigurations'
import type { PolicyConfiguration } from '@/features/policy-guard/public/types'
import {
  buildAllowlistWorkspace,
  decodeApplyConfiguration,
  erc20TransferConfiguration,
  serveAllowlistRpc,
  serveAllowlistWorkspace,
  signedInState,
  type AllowlistWorkspace,
} from '../../mocks/allowlistWorkspace'
import ApplyAllowlistFlow from '..'

// The connected wallet comes from web3-onboard, which has no network equivalent.
jest.mock('@/hooks/wallets/useWallet', () => ({
  __esModule: true,
  default: jest.fn(),
  useSigner: () => null,
  useWalletContext: () => null,
}))

type PreviewRequest = { chainId: string; safeAddress: string; body: PreviewTransactionDto }

const recordPreviews = () => {
  const previews: PreviewRequest[] = []
  server.use(
    http.post<{ chainId: string; safeAddress: string }, PreviewTransactionDto>(
      `${GATEWAY_URL}/v1/chains/:chainId/transactions/:safeAddress/preview`,
      async ({ params, request }) => {
        previews.push({ chainId: params.chainId, safeAddress: params.safeAddress, body: await request.json() })
        return HttpResponse.json({ message: 'Not under test' }, { status: 500 })
      },
    ),
  )
  return previews
}

const servePreview = () =>
  server.use(
    http.post<{ chainId: string; safeAddress: string }, PreviewTransactionDto>(
      `${GATEWAY_URL}/v1/chains/:chainId/transactions/:safeAddress/preview`,
      async ({ request }) => {
        const { to, operation } = await request.json()
        return HttpResponse.json({ txInfo: {}, txData: { to: { value: to }, operation } })
      },
    ),
  )

describe('ApplyAllowlistFlow', () => {
  let workspace: AllowlistWorkspace

  const renderFlow = (configurations: PolicyConfiguration[]) =>
    render(
      <ApplyAllowlistFlow
        chainId={workspace.safe.chainId}
        safeAddress={workspace.safe.address.value}
        guardAddress={workspace.guardAddress}
        operation={faker.helpers.arrayElement(['create', 'update', 'remove'] as const)}
        configurations={configurations}
      />,
      { initialReduxState: signedInState() },
    )

  beforeEach(() => {
    workspace = buildAllowlistWorkspace()
    jest.mocked(useWallet).mockReturnValue(workspace.wallet)
    serveAllowlistWorkspace(workspace)
    serveAllowlistRpc(workspace)
  })

  it('previews one applyConfiguration call to the guard carrying exactly the stored configurations', async () => {
    const previews = recordPreviews()
    const configurations = [
      erc20TransferConfiguration(fakerChecksummedAddress(), [fakerChecksummedAddress(), fakerChecksummedAddress()]),
      erc20TransferConfiguration(fakerChecksummedAddress(), [fakerChecksummedAddress()]),
    ]

    renderFlow(configurations)

    await waitFor(() => expect(previews).toHaveLength(1), { timeout: 5_000 })
    const [{ chainId, safeAddress, body }] = previews
    expect({ chainId, safeAddress }).toEqual({
      chainId: workspace.safe.chainId,
      safeAddress: workspace.safe.address.value,
    })
    expect(body).toMatchObject({ to: workspace.guardAddress, value: '0', operation: 0 })
    expect(decodeApplyConfiguration(body.data ?? '')).toEqual(configurations)
  })

  it('should, when the configurations set up rules, show the apply summary under the Apply allowlist title', async () => {
    servePreview()
    renderFlow([erc20TransferConfiguration(fakerChecksummedAddress(), [fakerChecksummedAddress()])])

    expect(await screen.findByTestId('apply-allowlist-summary', {}, { timeout: 5_000 })).toHaveTextContent(
      APPLY_SUMMARY_TITLE,
    )
    expect(screen.getByTestId('modal-title')).toHaveTextContent(APPLY_REVIEW_STEP_TITLE)
  })

  it('should, when the configurations remove the allowlist, show the removal summary under the Apply removal title', async () => {
    servePreview()
    renderFlow(
      buildAllowlistRemovalConfigurations({
        chainId: workspace.safe.chainId,
        safeAddress: workspace.safe.address.value,
        rules: [{ tokenAddress: fakerChecksummedAddress(), recipients: [fakerChecksummedAddress()] }],
      }),
    )

    expect(await screen.findByTestId('apply-allowlist-summary', {}, { timeout: 5_000 })).toHaveTextContent(
      APPLY_REMOVAL_SUMMARY_TITLE,
    )
    expect(screen.getByTestId('modal-title')).toHaveTextContent(APPLY_REMOVAL_REVIEW_STEP_TITLE)
  })
})
