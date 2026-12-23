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
import { SET_GUARD_SELECTOR } from '@/features/policy-guard/public/services/guardExit'
import { fakerChecksummedAddress } from '@/tests/test-utils'
import { shortenAddress } from '@safe-global/utils/utils/formatters'
import {
  POLICY_LABELS,
  RULE_DELEGATE_CALL_LABEL,
  SAFE_SETTER_LABELS,
  SAFE_SETTER_RULE_DESCRIPTIONS,
} from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'
import { toPolicyReviewDisplay, toPolicyReview } from '../policyReview'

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

  it('lists the fallback access with the other rules, whether a change sets or unbinds it', () => {
    const deny = configuration({
      target: ZERO_ADDRESS,
      selector: NATIVE_TRANSFER_SELECTOR,
      policy: policyOf('DenyPolicy'),
    })
    const removed = { ...unbind(ZERO_ADDRESS, NATIVE_TRANSFER_SELECTOR), operation: OperationType.DelegateCall }

    expect(review([deny, removed]).otherConfigurations).toEqual([
      { kind: 'deny', change: 'added', configuration: deny },
      { kind: 'removal', change: 'removed', configuration: removed },
    ])
  })

  it('lists a fallback bound to the native transfer policy with the other rules, not as a transfer to the zero address', () => {
    const anyAddress = configuration({
      target: ZERO_ADDRESS,
      selector: NATIVE_TRANSFER_SELECTOR,
      policy: policyOf('NativeTransferPolicy'),
    })

    const { transfers, otherConfigurations } = review([anyAddress])

    expect(transfers).toEqual([])
    expect(otherConfigurations).toEqual([{ kind: 'native', change: 'added', configuration: anyAddress }])
  })

  it('lists the setter configurations that a first setup clears as removed signer actions', () => {
    const cleared = clearGuardExitConfigurations(SAFE)

    const { signerActions, otherConfigurations } = review(cleared)

    expect(signerActions).toEqual(
      cleared.map((configuration) => ({ kind: 'removal', change: 'removed', configuration })),
    )
    expect(otherConfigurations).toEqual([])
  })

  it('lists a removal of a rule that is not on a Safe setter with the other rules', () => {
    const removed = unbind(SAFE, '0x12345678')

    const { signerActions, otherConfigurations } = review([removed])

    expect(otherConfigurations).toEqual([{ kind: 'removal', change: 'removed', configuration: removed }])
    expect(signerActions).toEqual([])
  })

  it('lists a configuration that binds a policy the app does not know apart from every other group', () => {
    const unknown = configuration({ policy: fakerChecksummedAddress() })

    const { otherConfigurations, transfers } = review([unknown])

    expect(otherConfigurations).toEqual([{ kind: 'unknown', change: 'added', configuration: unknown }])
    expect(transfers).toEqual([])
  })

  it('lists a deny on one call with the other rules', () => {
    const denied = configuration({ policy: policyOf('DenyPolicy') })

    expect(review([denied]).otherConfigurations).toEqual([{ kind: 'deny', change: 'added', configuration: denied }])
  })

  it('lists a token or native configuration that runs as a delegate call as a configuration, not as a transfer', () => {
    const token = configuration({
      data: encodeErc20TransferPolicyData([ALICE]),
      operation: OperationType.DelegateCall,
    })
    const native = configuration({
      target: ALICE,
      selector: NATIVE_TRANSFER_SELECTOR,
      policy: policyOf('NativeTransferPolicy'),
      operation: OperationType.DelegateCall,
    })
    const removed = { ...unbind(TOKEN, ERC20_TRANSFER_SELECTOR), operation: OperationType.DelegateCall }

    const { transfers, otherConfigurations } = review([token, native, removed])

    expect(transfers).toEqual([])
    expect(otherConfigurations).toEqual([
      { kind: 'erc20', change: 'added', configuration: token },
      { kind: 'native', change: 'added', configuration: native },
      { kind: 'removal', change: 'removed', configuration: removed },
    ])
  })

  it('lists a token configuration whose recipients do not decode as a configuration, not as an empty token', () => {
    const undecodable = configuration({ data: '0x1234' })

    const { transfers, otherConfigurations } = review([undecodable])

    expect(transfers).toEqual([])
    expect(otherConfigurations).toEqual([{ kind: 'erc20', change: 'added', configuration: undecodable }])
  })
})

describe('toPolicyReviewDisplay', () => {
  const named = (configurations: PolicyConfiguration[]) =>
    toPolicyReviewDisplay(CHAIN_ID, SAFE, configurations, () => ({}))

  it('names the selector and the delegate call of a configuration, also when a change removes it', () => {
    const allowed = configuration({ policy: policyOf('AllowPolicy'), operation: OperationType.DelegateCall })
    const removed = { ...unbind(TOKEN, ERC20_TRANSFER_SELECTOR), operation: OperationType.DelegateCall }
    const where = `${shortenAddress(TOKEN)} · ${ERC20_TRANSFER_SELECTOR} · ${RULE_DELEGATE_CALL_LABEL}`

    const { signerActions, otherConfigurations } = named([allowed, removed])

    expect(signerActions).toEqual([expect.objectContaining({ title: POLICY_LABELS.allowCall, description: where })])
    expect(otherConfigurations).toEqual([expect.objectContaining({ title: where, description: POLICY_LABELS.removal })])
  })

  it('names the fallback access by its target only, since its empty selector stands for any function', () => {
    const fallback = configuration({
      target: ZERO_ADDRESS,
      selector: NATIVE_TRANSFER_SELECTOR,
      policy: policyOf('DenyPolicy'),
    })

    const [entry] = named([fallback]).otherConfigurations

    expect(entry.description).not.toContain(NATIVE_TRANSFER_SELECTOR)
  })

  it('names a Safe setter rule by what the setter changes, whether a change clears or allows it', () => {
    const cleared = unbind(SAFE, SET_GUARD_SELECTOR)
    const allowed = configuration({ target: SAFE, selector: SET_GUARD_SELECTOR, policy: policyOf('AllowPolicy') })

    const [removed, added] = named([cleared, allowed]).signerActions

    expect(removed).toEqual(
      expect.objectContaining({
        title: SAFE_SETTER_LABELS.setGuard,
        description: SAFE_SETTER_RULE_DESCRIPTIONS.removed,
      }),
    )
    expect(added).toEqual(
      expect.objectContaining({ title: SAFE_SETTER_LABELS.setGuard, description: SAFE_SETTER_RULE_DESCRIPTIONS.added }),
    )
  })

  it('keeps the label of a policy other than allow on a Safe setter', () => {
    const denied = configuration({ target: SAFE, selector: SET_GUARD_SELECTOR, policy: policyOf('DenyPolicy') })

    const [entry] = named([denied]).otherConfigurations

    expect(entry.title).toBe(POLICY_LABELS.deny)
  })

  it('gives each configuration its own id when a change lists the same target and selector twice', () => {
    const first = unbind(SAFE, SET_GUARD_SELECTOR)

    const { signerActions } = named([first, { ...first }])

    expect(new Set(signerActions.map(({ id }) => id)).size).toBe(2)
  })
})
