import { OperationType } from '@safe-global/types-kit'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import { NATIVE_TRANSFER_SELECTOR } from '@safe-global/utils/features/policy-guard/constants'
import type { PolicyConfiguration } from '@/features/policy-guard/public/types'
import {
  buildAllowlistRemovalConfigurations,
  clearGuardExitConfigurations,
  encodeErc20TransferPolicyData,
  ERC20_TRANSFER_SELECTOR,
} from '@/features/policy-guard/public/services/allowlistConfigurations'
import {
  getPolicyEngineAddress,
  type PolicyEngineContract,
} from '@/features/policy-guard/public/services/policyEngineDeployments'
import { fakerChecksummedAddress } from '@/tests/test-utils'
import { toPolicyReview } from '../policyReview'

const CHAIN_ID = '11155111'
const SAFE = fakerChecksummedAddress()
const TOKEN = fakerChecksummedAddress()
const ALICE = fakerChecksummedAddress()
const BOB = fakerChecksummedAddress()
const PERMISSION_NONE = 0

const policyOf = (contract: PolicyEngineContract): string => getPolicyEngineAddress(CHAIN_ID, contract) ?? ''

const configuration = (overrides: Partial<PolicyConfiguration>): PolicyConfiguration => ({
  target: TOKEN,
  selector: ERC20_TRANSFER_SELECTOR,
  operation: OperationType.Call,
  policy: policyOf('ERC20TransferPolicy'),
  data: '0x',
  ...overrides,
})

const unbind = (target: string, selector: string): PolicyConfiguration =>
  configuration({ target, selector, policy: ZERO_ADDRESS })

const review = (configurations: PolicyConfiguration[]) => toPolicyReview(CHAIN_ID, SAFE, configurations)

describe('toPolicyReview', () => {
  it('lists the recipients a token configuration allows as added and the ones a second configuration revokes as removed, under the one token', () => {
    const allow = configuration({ data: encodeErc20TransferPolicyData([ALICE]) })
    const revoke = configuration({ data: encodeErc20TransferPolicyData([BOB], PERMISSION_NONE) })

    expect(review([allow, revoke]).transfers).toEqual([
      {
        token: TOKEN,
        isRemoved: false,
        recipients: [
          { address: ALICE, change: 'added' },
          { address: BOB, change: 'removed' },
        ],
        configurations: [allow, revoke],
      },
    ])
  })

  it('marks the token as removed when its configuration is unbound after its recipients are revoked', () => {
    const configurations = buildAllowlistRemovalConfigurations({
      chainId: CHAIN_ID,
      safeAddress: SAFE,
      rules: [{ tokenAddress: TOKEN, recipients: [ALICE] }],
    })

    const [transfer] = review(configurations).transfers

    expect(transfer).toMatchObject({
      token: TOKEN,
      isRemoved: true,
      recipients: [{ address: ALICE, change: 'removed' }],
    })
  })

  it('lists the native recipients a change adds and unbinds under the native asset', () => {
    const add = configuration({
      target: ALICE,
      selector: NATIVE_TRANSFER_SELECTOR,
      policy: policyOf('NativeTransferPolicy'),
    })

    expect(review([add, unbind(BOB, NATIVE_TRANSFER_SELECTOR)]).transfers).toMatchObject([
      {
        token: ZERO_ADDRESS,
        isRemoved: false,
        recipients: [
          { address: ALICE, change: 'added' },
          { address: BOB, change: 'removed' },
        ],
      },
    ])
  })

  it('lists batches, the reject access and calls that are always allowed as what the signers can still do', () => {
    const batch = configuration({ target: fakerChecksummedAddress(), policy: policyOf('MultiSendPolicy') })
    const reject = configuration({ target: SAFE, selector: NATIVE_TRANSFER_SELECTOR, policy: policyOf('AllowPolicy') })
    const exit = configuration({ target: SAFE, policy: policyOf('AllowPolicy') })

    expect(review([batch, reject, exit]).signerActions).toEqual([
      { kind: 'multiSend', change: 'added', configuration: batch },
      { kind: 'reject', change: 'added', configuration: reject },
      { kind: 'allowCall', change: 'added', configuration: exit },
    ])
  })

  it('lists the reject access that a change unbinds as a removed signer action, not as a native recipient', () => {
    const removed = unbind(SAFE, NATIVE_TRANSFER_SELECTOR)

    const { signerActions, transfers } = review([removed])

    expect(signerActions).toEqual([{ kind: 'reject', change: 'removed', configuration: removed }])
    expect(transfers).toEqual([])
  })

  it('lists the fallback access under everything else, whether a change sets or unbinds it', () => {
    const deny = configuration({
      target: ZERO_ADDRESS,
      selector: NATIVE_TRANSFER_SELECTOR,
      policy: policyOf('DenyPolicy'),
    })
    const removed = { ...unbind(ZERO_ADDRESS, NATIVE_TRANSFER_SELECTOR), operation: OperationType.DelegateCall }

    expect(review([deny, removed]).everythingElse).toEqual([
      { kind: 'deny', change: 'added', configuration: deny },
      { kind: 'removal', change: 'removed', configuration: removed },
    ])
  })

  it('keeps the setter configurations that a first setup clears with the removed configurations', () => {
    const cleared = clearGuardExitConfigurations(SAFE)

    const { removedConfigurations, signerActions } = review(cleared)

    expect(removedConfigurations).toEqual(
      cleared.map((configuration) => ({ kind: 'removal', change: 'removed', configuration })),
    )
    expect(signerActions).toEqual([])
  })

  it('lists a configuration that binds a policy the app does not know apart from every other group', () => {
    const unknown = configuration({ policy: fakerChecksummedAddress() })

    const { otherConfigurations, transfers } = review([unknown])

    expect(otherConfigurations).toEqual([{ kind: 'unknown', change: 'added', configuration: unknown }])
    expect(transfers).toEqual([])
  })

  it('lists a deny on one call apart from the fallback', () => {
    const denied = configuration({ policy: policyOf('DenyPolicy') })

    const { otherConfigurations, everythingElse } = review([denied])

    expect(otherConfigurations).toEqual([{ kind: 'deny', change: 'added', configuration: denied }])
    expect(everythingElse).toEqual([])
  })
})
