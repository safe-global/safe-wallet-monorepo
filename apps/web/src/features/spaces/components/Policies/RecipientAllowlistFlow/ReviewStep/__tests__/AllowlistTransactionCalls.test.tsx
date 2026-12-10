import { faker } from '@faker-js/faker'
import { encodeMultiSendData } from '@safe-global/protocol-kit'
import { OperationType, type MetaTransactionData } from '@safe-global/types-kit'
import { AbiCoder, Interface } from 'ethers'
import { checksumAddress } from '@safe-global/utils/utils/addresses'
import { fireEvent, render, screen, within } from '@/tests/test-utils'
import { safeTxBuilder, safeTxDataBuilder } from '@/tests/builders/safeTx'
import { POLICY_GUARD_NAME } from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'
import type { PolicyConfiguration } from '@/features/policy-guard/public/types'
import {
  buildAllowlistRemovalConfigurations,
  encodeErc20TransferPolicyData,
} from '@/features/policy-guard/public/services/allowlistConfigurations'
import {
  getPolicyEngineAddress,
  getPolicyGuardAddress,
} from '@/features/policy-guard/public/services/policyEngineDeployments'
import { getMultiSendCallOnlyDeployment } from '@safe-global/safe-deployments'
import * as encoders from '@/features/policy-guard/public/services/policyGuardEncoders'
import * as useChainsModule from '@/hooks/useChains'
import { useSafeScope } from '@safe-global/views/components/tx-flow/safe-scope/context'
import AllowlistTransactionCalls from '../AllowlistTransactionCalls'

const CHAIN_ID = '11155111'

const SAFE = checksumAddress(faker.finance.ethereumAddress())
const GUARD = getPolicyGuardAddress(CHAIN_ID) ?? ''
const USDC = checksumAddress(faker.finance.ethereumAddress())
const POLICY = getPolicyEngineAddress(CHAIN_ID, 'ERC20TransferPolicy') ?? ''
const RECIPIENT = checksumAddress(faker.finance.ethereumAddress())
const OTHER = checksumAddress(faker.finance.ethereumAddress())
const MULTI_SEND =
  getMultiSendCallOnlyDeployment({ version: '1.4.1', network: CHAIN_ID })?.networkAddresses[CHAIN_ID] ?? ''

const mockResolveName = (address: string): string => (address === RECIPIENT ? 'Alice' : '')

jest.mock('@safe-global/views/components/tx-flow/safe-scope/context', () => ({
  ...jest.requireActual('@safe-global/views/components/tx-flow/safe-scope/context'),
  useSafeScope: jest.fn(),
}))
jest.mock('@/hooks/useSpendingLimitTokenOptions', () => ({
  __esModule: true,
  default: () => ({ options: [] }),
}))
jest.mock('@/hooks/useAllAddressBooks', () => ({
  ContactSource: { space: 'space', local: 'local' },
  useAddressBookItem: () => undefined,
  useMergedAddressBooks: () => ({ list: [], has: () => false, get: () => undefined }),
  useSafeNameResolver: () => mockResolveName,
}))

const configurationFor = (recipients: string[]): PolicyConfiguration => ({
  target: USDC,
  selector: '0xa9059cbb',
  operation: 0,
  policy: POLICY,
  data: encodeErc20TransferPolicyData(recipients),
})

const multiSendInterface = new Interface(['function multiSend(bytes transactions)'])

const safeTxOf = (call: Pick<MetaTransactionData, 'to' | 'data'> & { operation?: OperationType }) =>
  safeTxBuilder()
    .with({
      data: safeTxDataBuilder()
        .with({ to: call.to, value: '0', data: call.data, operation: call.operation ?? OperationType.Call })
        .build(),
    })
    .build()

const multiSendOf = (calls: MetaTransactionData[], multiSend = MULTI_SEND) =>
  safeTxOf({
    to: multiSend,
    data: multiSendInterface.encodeFunctionData('multiSend', [
      encodeMultiSendData(calls.map((call) => ({ ...call, operation: OperationType.Call }))),
    ]),
    operation: OperationType.DelegateCall,
  })

const actionLabels = () => screen.getAllByTestId('action-item').map((item) => item.textContent)

describe('AllowlistTransactionCalls', () => {
  beforeEach(() => {
    jest.spyOn(useChainsModule, 'useHasFeature').mockReturnValue(true)
    jest
      .mocked(useSafeScope)
      .mockReturnValue({ chainId: CHAIN_ID, safeAddress: SAFE } as unknown as ReturnType<typeof useSafeScope>)
  })

  it('should, when the setup is a MultiSend that configures immediately, list every call of the setup and its rules', () => {
    const configurations = [configurationFor([RECIPIENT])]
    const safeTx = multiSendOf(encoders.createFirstSetupTxs({ safeAddress: SAFE, guardAddress: GUARD, configurations }))
    render(<AllowlistTransactionCalls safeTx={safeTx} />)

    expect(actionLabels()).toEqual(['1SafePolicyGuard: configureImmediately', '2setGuard', '3setModuleGuard'])

    fireEvent.click(screen.getAllByTestId('action-item')[0])

    const [rule] = screen.getAllByTestId('allowlist-rule')
    expect(rule).toHaveTextContent('Rule 1 of 1')
    expect(within(rule).getByText('Token withdraw allowlist')).toBeInTheDocument()
    expect(within(rule).getByText('Alice')).toBeInTheDocument()
  })

  it('should, when Expand all is clicked on a first setup, show the rules of the configuring call', () => {
    const configurations = [configurationFor([RECIPIENT])]
    render(
      <AllowlistTransactionCalls
        safeTx={multiSendOf(encoders.createFirstSetupTxs({ safeAddress: SAFE, guardAddress: GUARD, configurations }))}
      />,
    )

    fireEvent.click(screen.getByTestId('expande-all-btn'))

    expect(screen.getAllByTestId('allowlist-rule')).toHaveLength(configurations.length)
  })

  it('should, when Collapse all is clicked after Expand all, hide the rules again', () => {
    const configurations = [configurationFor([RECIPIENT])]
    render(
      <AllowlistTransactionCalls
        safeTx={multiSendOf(encoders.createFirstSetupTxs({ safeAddress: SAFE, guardAddress: GUARD, configurations }))}
      />,
    )
    fireEvent.click(screen.getByTestId('expande-all-btn'))

    fireEvent.click(screen.getByTestId('collapse-all-btn'))

    expect(screen.queryByTestId('allowlist-rule')).not.toBeInTheDocument()
  })

  it('should, when the setup lets the signers reject, label that rule as reject transactions', () => {
    const rejectRule: PolicyConfiguration = {
      target: SAFE,
      selector: '0x00000000',
      operation: 0,
      policy: getPolicyEngineAddress(CHAIN_ID, 'AllowPolicy') ?? '',
      data: '0x',
    }
    const configurations = [configurationFor([RECIPIENT]), rejectRule]
    const safeTx = multiSendOf(encoders.createFirstSetupTxs({ safeAddress: SAFE, guardAddress: GUARD, configurations }))
    render(<AllowlistTransactionCalls safeTx={safeTx} />)

    fireEvent.click(screen.getAllByTestId('action-item')[0])

    const [, reject] = screen.getAllByTestId('allowlist-rule')
    expect(within(reject).getByText('Reject transactions')).toBeInTheDocument()
    expect(within(reject).getByText('Lets the signers reject a queued transaction.')).toBeInTheDocument()
  })

  it('should, when the transaction applies a configuration, list the rules being applied', () => {
    const configurations = [configurationFor([RECIPIENT, OTHER])]
    render(<AllowlistTransactionCalls safeTx={safeTxOf(encoders.createApplyConfigurationTx(GUARD, configurations))} />)

    expect(actionLabels()).toEqual(['1SafePolicyGuard: applyConfiguration'])

    fireEvent.click(screen.getByTestId('action-item'))

    const [rule] = screen.getAllByTestId('allowlist-rule')
    expect(rule).toHaveTextContent('Rule 1 of 1')
    expect(rule).toHaveTextContent(OTHER)
  })

  it('should, when a rule revokes one recipient and allows another, list the revoked one only as removed', () => {
    const PERMISSION_NONE = 0
    const PERMISSION_ALWAYS = 2
    const mixed: PolicyConfiguration = {
      ...configurationFor([]),
      data: AbiCoder.defaultAbiCoder().encode(
        ['tuple(address recipient, uint8 permission)[]'],
        [
          [
            [RECIPIENT, PERMISSION_NONE],
            [OTHER, PERMISSION_ALWAYS],
          ],
        ],
      ),
    }
    render(<AllowlistTransactionCalls safeTx={safeTxOf(encoders.createApplyConfigurationTx(GUARD, [mixed]))} />)

    fireEvent.click(screen.getByTestId('action-item'))

    expect(screen.getByTestId('rule-removed-recipients')).toHaveTextContent('Alice')
    expect(screen.getByTestId('rule-allowed-recipients')).not.toHaveTextContent('Alice')
    expect(screen.getByTestId('rule-allowed-recipients')).toHaveTextContent(OTHER)
  })

  it('should, when a rule carries data that is not a recipient list, list the rule without recipients', () => {
    const malformed: PolicyConfiguration = { ...configurationFor([]), data: '0xdeadbeef' }
    render(<AllowlistTransactionCalls safeTx={safeTxOf(encoders.createApplyConfigurationTx(GUARD, [malformed]))} />)

    fireEvent.click(screen.getByTestId('action-item'))

    expect(screen.getByTestId('allowlist-rule')).toHaveTextContent('Rule 1 of 1')
    expect(screen.queryByTestId('rule-allowed-recipients')).not.toBeInTheDocument()
  })

  it('should, when the requested rules hash to the root of the request, list them', () => {
    const configurations = [configurationFor([RECIPIENT])]
    const request = encoders.createRequestConfigurationTx(GUARD, encoders.getConfigurationRoot(configurations))
    render(<AllowlistTransactionCalls safeTx={safeTxOf(request)} requestedConfigurations={configurations} />)

    fireEvent.click(screen.getByTestId('action-item'))

    expect(screen.getByTestId('allowlist-rule')).toHaveTextContent('Rule 1 of 1')
  })

  it('should, when the requested configurations do not hash to the root of the request, list no rules', () => {
    const request = encoders.createRequestConfigurationTx(
      GUARD,
      encoders.getConfigurationRoot([configurationFor([RECIPIENT])]),
    )
    render(
      <AllowlistTransactionCalls safeTx={safeTxOf(request)} requestedConfigurations={[configurationFor([OTHER])]} />,
    )

    expect(actionLabels()).toEqual(['1SafePolicyGuard: requestConfiguration'])

    fireEvent.click(screen.getByTestId('action-item'))

    expect(screen.queryByTestId('allowlist-rule')).not.toBeInTheDocument()
  })

  it('should, when the batch withdraws a held request before requesting it again, list the rules under the request only', () => {
    const configurations = [configurationFor([RECIPIENT])]
    const root = encoders.getConfigurationRoot(configurations)
    const safeTx = multiSendOf(encoders.createRequestConfigurationTxs(GUARD, [root], [root]))
    render(<AllowlistTransactionCalls safeTx={safeTx} requestedConfigurations={configurations} />)

    const [withdrawal, request] = screen.getAllByTestId('action-item')
    fireEvent.click(withdrawal)
    fireEvent.click(request)

    expect(actionLabels()).toEqual(['1SafePolicyGuard: invalidateRoot', '2SafePolicyGuard: requestConfiguration'])
    expect(screen.getAllByTestId('allowlist-rule')).toHaveLength(configurations.length)
  })

  it('should, when the configurations from the server hash to the root of the request, not warn the signer', () => {
    const configurations = [configurationFor([RECIPIENT])]
    const request = encoders.createRequestConfigurationTx(GUARD, encoders.getConfigurationRoot(configurations))

    render(<AllowlistTransactionCalls safeTx={safeTxOf(request)} requestedConfigurations={configurations} />)

    expect(screen.queryByTestId('allowlist-configuration-mismatch')).not.toBeInTheDocument()
  })

  it("should, when the configurations from the server don't hash to the root of the request, warn the signer", () => {
    const request = encoders.createRequestConfigurationTx(
      GUARD,
      encoders.getConfigurationRoot([configurationFor([RECIPIENT])]),
    )

    render(
      <AllowlistTransactionCalls safeTx={safeTxOf(request)} requestedConfigurations={[configurationFor([OTHER])]} />,
    )

    expect(screen.getByTestId('allowlist-configuration-mismatch')).toHaveTextContent(
      "The rules from the server don't match this transaction",
    )
  })

  it('should, when the transaction applies a removal, label each of its rules by what it does', () => {
    const configurations = buildAllowlistRemovalConfigurations({
      chainId: CHAIN_ID,
      safeAddress: SAFE,
      rules: [{ tokenAddress: USDC, recipients: [RECIPIENT] }],
    })
    render(<AllowlistTransactionCalls safeTx={safeTxOf(encoders.createApplyConfigurationTx(GUARD, configurations))} />)

    fireEvent.click(screen.getByTestId('action-item'))

    const [revoke, unbind, allowSetGuard, allowSetModuleGuard] = screen.getAllByTestId('allowlist-rule')
    expect(within(revoke).getByText('Removed recipients')).toBeInTheDocument()
    expect(within(revoke).getByText('Alice')).toBeInTheDocument()
    expect(unbind).toHaveTextContent('None, the rule is deleted')
    expect(allowSetGuard).toHaveTextContent('Always allowed')
    expect(allowSetModuleGuard).toHaveTextContent('Always allowed')
  })

  it('should, when a removal requests its one root, list the deletes and the rules that let the guard come off under the one request', () => {
    const removal = buildAllowlistRemovalConfigurations({
      chainId: CHAIN_ID,
      safeAddress: SAFE,
      rules: [{ tokenAddress: USDC, recipients: [RECIPIENT] }],
    })
    const request = encoders.createRequestConfigurationTx(GUARD, encoders.getConfigurationRoot(removal))
    render(<AllowlistTransactionCalls safeTx={safeTxOf(request)} requestedConfigurations={removal} />)

    expect(actionLabels()).toEqual(['1SafePolicyGuard: requestConfiguration'])

    fireEvent.click(screen.getByTestId('action-item'))

    const rules = screen.getAllByTestId('allowlist-rule')
    expect(rules).toHaveLength(removal.length)
    expect(rules[rules.length - 1]).toHaveTextContent(`Rule ${removal.length} of ${removal.length}`)
    expect(screen.queryByTestId('allowlist-configuration-mismatch')).not.toBeInTheDocument()
  })

  it('should, when a cancel withdraws a root and the stored rules hash to it, list the rules it withdraws', () => {
    const configurations = [configurationFor([RECIPIENT])]
    const cancel = encoders.createInvalidateRootTx(GUARD, encoders.getConfigurationRoot(configurations))
    render(<AllowlistTransactionCalls safeTx={safeTxOf(cancel)} invalidatedConfigurations={[configurations]} />)

    fireEvent.click(screen.getByTestId('action-item'))

    const rule = screen.getByTestId('allowlist-rule')
    expect(rule).toHaveTextContent('Rule 1 of 1')
    expect(within(rule).getByText('Alice')).toBeInTheDocument()
    expect(screen.queryByTestId('allowlist-configuration-mismatch')).not.toBeInTheDocument()
  })

  it('should, when the stored rules do not hash to the root a cancel withdraws, list no rules and warn without telling the signer not to sign', () => {
    const cancel = encoders.createInvalidateRootTx(
      GUARD,
      encoders.getConfigurationRoot([configurationFor([RECIPIENT])]),
    )
    render(
      <AllowlistTransactionCalls safeTx={safeTxOf(cancel)} invalidatedConfigurations={[[configurationFor([OTHER])]]} />,
    )

    fireEvent.click(screen.getByTestId('action-item'))

    expect(screen.queryByTestId('allowlist-rule')).not.toBeInTheDocument()
    const warning = screen.getByTestId('allowlist-configuration-mismatch')
    expect(warning).toHaveTextContent("The rules from the server don't match this cancel")
    expect(warning).toHaveTextContent('The cancel only withdraws the roots listed below')
    expect(warning).not.toHaveTextContent("Don't sign it")
  })

  it('should, when a cancel withdraws the two roots of a removal, list the rules of each under its own call', () => {
    const deletion = [configurationFor([RECIPIENT])]
    const cleanup = buildGuardRemovalCleanupConfigurations(CHAIN_ID, SAFE)
    const safeTx = multiSendOf(
      [deletion, cleanup].map((stored) =>
        encoders.createInvalidateRootTx(GUARD, encoders.getConfigurationRoot(stored)),
      ),
    )
    render(<AllowlistTransactionCalls safeTx={safeTx} invalidatedConfigurations={[cleanup, deletion]} />)

    const [deletionCall, cleanupCall] = screen.getAllByTestId('action-accordion')
    fireEvent.click(within(deletionCall).getByTestId('action-item'))
    fireEvent.click(within(cleanupCall).getByTestId('action-item'))

    expect(within(deletionCall).getAllByTestId('allowlist-rule')).toHaveLength(deletion.length)
    expect(within(cleanupCall).getAllByTestId('allowlist-rule')).toHaveLength(cleanup.length)
  })

  it('should, when the batch takes the guard off, not name the zero address the guard', () => {
    const handler = checksumAddress(faker.finance.ethereumAddress())
    render(<AllowlistTransactionCalls safeTx={multiSendOf(encoders.createRemoveGuardTxs(SAFE, handler))} />)

    expect(actionLabels()).toEqual(['1setGuard', '2setModuleGuard', '3setFallbackHandler'])

    fireEvent.click(screen.getAllByTestId('action-item')[0])

    expect(screen.getByText('guard')).toBeInTheDocument()
    expect(screen.queryByText('SafePolicyGuard')).not.toBeInTheDocument()
  })

  it('should, when the transaction has not been built yet, render nothing', () => {
    const { container } = render(<AllowlistTransactionCalls />)

    expect(container).toBeEmptyDOMElement()
  })

  it('should, when the allowlist flag is off, render nothing', () => {
    jest.spyOn(useChainsModule, 'useHasFeature').mockReturnValue(false)
    const safeTx = safeTxOf(encoders.createApplyConfigurationTx(GUARD, [configurationFor([RECIPIENT])]))

    const { container } = render(<AllowlistTransactionCalls safeTx={safeTx} />)

    expect(container).toBeEmptyDOMElement()
  })

  it('should, when no Safe is in scope, render nothing', () => {
    jest.mocked(useSafeScope).mockReturnValue(undefined)
    const safeTx = safeTxOf(encoders.createApplyConfigurationTx(GUARD, [configurationFor([RECIPIENT])]))

    const { container } = render(<AllowlistTransactionCalls safeTx={safeTx} />)

    expect(container).toBeEmptyDOMElement()
  })

  it('should, when a guard function is called on an address that is not one of our guards, not name it the policy guard nor list rules', () => {
    const otherContract = checksumAddress(faker.finance.ethereumAddress())
    const configurations = [configurationFor([RECIPIENT])]
    const apply = encoders.createApplyConfigurationTx(GUARD, configurations)
    render(<AllowlistTransactionCalls safeTx={safeTxOf({ to: otherContract, data: apply.data })} />)

    fireEvent.click(screen.getByTestId('action-item'))

    expect(document.body).not.toHaveTextContent(POLICY_GUARD_NAME)
    expect(screen.queryByTestId('rule-allowed-recipients')).not.toBeInTheDocument()
  })

  it('should, when a delegate call goes to our guard, not name it the policy guard nor list rules', () => {
    const configurations = [configurationFor([RECIPIENT])]
    const apply = encoders.createApplyConfigurationTx(GUARD, configurations)
    render(<AllowlistTransactionCalls safeTx={safeTxOf({ ...apply, operation: OperationType.DelegateCall })} />)

    fireEvent.click(screen.getByTestId('action-item'))

    expect(actionLabels()).toEqual([`1${apply.data.slice(0, 10)}`])
    expect(screen.queryByTestId('allowlist-rule')).not.toBeInTheDocument()
  })

  it('should, when a delegate call goes to the Safe, not describe it as a Safe setter', () => {
    const setGuard = encoders.createSetGuardTx(SAFE, GUARD)
    render(<AllowlistTransactionCalls safeTx={safeTxOf({ ...setGuard, operation: OperationType.DelegateCall })} />)

    fireEvent.click(screen.getByTestId('action-item'))

    expect(actionLabels()).toEqual([`1${setGuard.data.slice(0, 10)}`])
    expect(screen.queryByText('guard')).not.toBeInTheDocument()
  })

  it('should, when setGuard sets a contract that is not one of our guards, not name that contract the policy guard', () => {
    const otherGuard = checksumAddress(faker.finance.ethereumAddress())
    const setGuard = encoders.createSetGuardTx(SAFE, otherGuard)
    render(<AllowlistTransactionCalls safeTx={safeTxOf(setGuard)} />)

    fireEvent.click(screen.getByTestId('action-item'))

    expect(screen.queryByText(POLICY_GUARD_NAME)).not.toBeInTheDocument()
  })

  it('should, when setGuard sets one of our guards, name it the policy guard beside the value', () => {
    render(<AllowlistTransactionCalls safeTx={safeTxOf(encoders.createSetGuardTx(SAFE, GUARD))} />)

    fireEvent.click(screen.getByTestId('action-item'))

    expect(screen.getByText(POLICY_GUARD_NAME)).toBeInTheDocument()
  })

  it('should, when setFallbackHandler sets a contact, name the handler by the contact', () => {
    render(<AllowlistTransactionCalls safeTx={safeTxOf(encoders.createSetFallbackHandlerTx(SAFE, RECIPIENT))} />)

    fireEvent.click(screen.getByTestId('action-item'))

    expect(screen.getByText('handler')).toBeInTheDocument()
    expect(screen.getByText('Alice')).toBeInTheDocument()
  })

  it('should, when a batch is not sent to an official MultiSendCallOnly, show it as one call', () => {
    const configurations = [configurationFor([RECIPIENT])]
    const unofficialMultiSend = checksumAddress(faker.finance.ethereumAddress())
    const safeTx = multiSendOf(
      encoders.createFirstSetupTxs({ safeAddress: SAFE, guardAddress: GUARD, configurations }),
      unofficialMultiSend,
    )
    render(<AllowlistTransactionCalls safeTx={safeTx} />)

    expect(screen.getAllByTestId('action-item')).toHaveLength(1)
  })
})
