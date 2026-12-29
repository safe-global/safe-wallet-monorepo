import { faker } from '@faker-js/faker'
import { http, HttpResponse } from 'msw'
import type { PreviewTransactionDto } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import { GATEWAY_URL } from '@/config/gateway'
import useWallet from '@/hooks/wallets/useWallet'
import { server } from '@/tests/server'
import { fakerChecksummedAddress, render, screen, waitFor, within } from '@/tests/test-utils'
import * as txFlowModule from '@/components/tx-flow/TxFlow'
import {
  APPLY_REMOVAL_REVIEW_STEP_TITLE,
  APPLY_REMOVAL_SUMMARY_TITLE,
  APPLY_REVIEW_STEP_TITLE,
  APPLY_SUMMARY_DESCRIPTION,
  APPLY_SUMMARY_TITLE,
  CANCEL_SAME_NONCE_NOTE,
  applyRemovalSummaryDescription,
} from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'
import { buildAllowlistRemovalConfigurations } from '@/features/policy-guard/public/services/allowlistConfigurations'
import type { PolicyConfiguration } from '@/features/policy-guard/public/types'
import type { GuardSlotName } from '@safe-global/views/features/spaces/components/Policies/types'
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

const QUEUED_CANCEL_NONCE = 7

describe('ApplyAllowlistFlow', () => {
  let workspace: AllowlistWorkspace

  afterEach(() => {
    jest.restoreAllMocks()
  })

  const renderFlow = (
    configurations: PolicyConfiguration[],
    {
      nonce,
      onSubmit,
      missingGuardSlot,
    }: { nonce?: number; onSubmit?: txFlowModule.SubmitCallback; missingGuardSlot?: GuardSlotName } = {},
  ) =>
    render(
      <ApplyAllowlistFlow
        chainId={workspace.safe.chainId}
        safeAddress={workspace.safe.address.value}
        guardAddress={workspace.guardAddress}
        operation={faker.helpers.arrayElement(['create', 'update', 'remove'] as const)}
        configurations={configurations}
        nonce={nonce}
        missingGuardSlot={missingGuardSlot}
        onSubmit={onSubmit}
      />,
      { initialReduxState: signedInState() },
    )

  const rules = () => [erc20TransferConfiguration(fakerChecksummedAddress(), [fakerChecksummedAddress()])]

  const removal = () =>
    buildAllowlistRemovalConfigurations({
      chainId: workspace.safe.chainId,
      safeAddress: workspace.safe.address.value,
      rules: [{ tokenAddress: fakerChecksummedAddress(), recipients: [fakerChecksummedAddress()] }],
    })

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

  it.each([
    ['an edit', rules, APPLY_SUMMARY_DESCRIPTION],
    ['a removal', removal, applyRemovalSummaryDescription()],
  ])(
    'should say that only one of the apply and the cancel can be executed, when the apply of %s takes the nonce of a queued cancel',
    async (_, configurations, description) => {
      servePreview()

      renderFlow(configurations(), { nonce: QUEUED_CANCEL_NONCE })

      expect(await screen.findByTestId('apply-allowlist-summary', {}, { timeout: 5_000 })).toHaveTextContent(
        `${description} ${CANCEL_SAME_NONCE_NOTE}`,
      )
    },
  )

  it.each([
    ['in both slots', undefined, "Until it is, this Safe account can't send anything."],
    [
      'only in the module slot',
      'transaction' as const,
      "Until it is, modules can't send anything from this Safe account.",
    ],
  ])(
    'should, when a removal is applied with the guard %s, say what stays blocked until the guard is removed',
    async (_, missingGuardSlot, consequence) => {
      servePreview()

      renderFlow(removal(), { missingGuardSlot })

      expect(await screen.findByTestId('apply-allowlist-summary', {}, { timeout: 5_000 })).toHaveTextContent(
        consequence,
      )
    },
  )

  it('should not mention a shared nonce, when no cancel is queued', async () => {
    servePreview()

    renderFlow(rules())

    expect(await screen.findByTestId('apply-allowlist-summary', {}, { timeout: 5_000 })).not.toHaveTextContent(
      CANCEL_SAME_NONCE_NOTE,
    )
  })

  it('should show the nonce as fixed text, when the apply takes the nonce of a queued cancel', async () => {
    servePreview()

    renderFlow(rules(), { nonce: QUEUED_CANCEL_NONCE })

    const nonce = within(await screen.findByTestId('nonce-fld', {}, { timeout: 5_000 }))
    expect(await nonce.findByText(String(QUEUED_CANCEL_NONCE))).toBeInTheDocument()
    expect(nonce.queryByRole('combobox')).not.toBeInTheDocument()
  })

  it('should let the nonce be edited, when no cancel is queued', async () => {
    servePreview()

    renderFlow(rules())

    const nonce = within(await screen.findByTestId('nonce-fld', {}, { timeout: 5_000 }))
    expect(await nonce.findByRole('combobox')).toBeInTheDocument()
  })

  it('should tell the caller which transaction was submitted, once the apply is signed, proposed or executed', () => {
    const txFlow = jest.spyOn(txFlowModule, 'TxFlow').mockReturnValue(<div />)
    const onSubmit = jest.fn()
    const txId = `multisig_${workspace.safe.address.value}_${faker.string.hexadecimal({ length: 64, casing: 'lower' })}`
    renderFlow(rules(), { onSubmit })

    txFlow.mock.calls[0][0].onSubmit?.({ txId, isExecuted: false })

    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ txId, isExecuted: false }))
  })
})
