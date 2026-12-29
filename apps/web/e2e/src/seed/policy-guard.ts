// The policy engine postdates the fork block and the indexer mock reads no chain, so journeys install and register both
import { readFileSync } from 'node:fs'
import { AbiCoder, FunctionFragment, Interface, ZeroAddress, getAddress, keccak256, parseUnits } from 'ethers'
import { getMultiSendCallOnlyDeployments, getTokenCallbackHandlerDeployment } from '@safe-global/safe-deployments'
import { POLICY_CONFIGURATION_TUPLE } from '@safe-global/utils/services/policy-guard/policyGuardAbi'
import { registerGuardPolicies } from '../../environment/scenarios/policy-indexer.mjs'
import { executeTransaction, openSafe } from '../../environment/scenarios/safe.mjs'
import { readChain } from '../chain/local-provider'
import { CHAIN_IDS } from '../data/constants'
import type { Journey, JourneyEnvironment, OwnerName } from '../fixtures/journey.fixture'
import { seedQueuedTransaction, seedSafe, type QueuedTransaction, type SeededSafe } from './safe'
import { SEPOLIA_USDC, seedTokenBalance, waitForNativeBalance } from './tokens'

type ContractName =
  'SafePolicyGuard' | 'ERC20TransferPolicy' | 'ERC20ApprovePolicy' | 'AllowPolicy' | 'DenyPolicy' | 'MultiSendPolicy'

type PolicyEngineFixture = { contracts: Array<{ name: ContractName; address: string; code: string }> }

const fixture: PolicyEngineFixture = JSON.parse(
  readFileSync(new URL('./policy-engine-contracts.json', import.meta.url), 'utf8'),
)

const addressOf = (name: ContractName): string => {
  const contract = fixture.contracts.find((entry) => entry.name === name)
  if (!contract) {
    throw new Error(`policy-engine-contracts.json has no ${name}`)
  }
  return getAddress(contract.address)
}

/** The 5-minute delay guard that the wallet sets up on Sepolia */
export const POLICY_GUARD = addressOf('SafePolicyGuard')
export const ERC20_TRANSFER_POLICY = addressOf('ERC20TransferPolicy')
const ALLOW_POLICY = addressOf('AllowPolicy')
const DENY_POLICY = addressOf('DenyPolicy')
const MULTI_SEND_POLICY = addressOf('MultiSendPolicy')
/** The guard's `EXPIRY`: how long a requested root stays applicable after its delay */
export const ROOT_EXPIRY_SECONDS = 604_800

const ERC20_TRANSFER_SELECTOR = '0xa9059cbb'
const REJECT_SELECTOR = '0x00000000'
/** The guard's catch-all rule has the empty selector too; its zero target sets it apart */
const FALLBACK_SELECTOR = REJECT_SELECTOR
const MULTI_SEND_SELECTOR = '0x8d80ff0a'
/** `setGuard`, `setModuleGuard` and `setFallbackHandler` of the Safe, in the wallet's order */
const SAFE_SETTERS = [
  FunctionFragment.from('function setGuard(address guard)'),
  FunctionFragment.from('function setModuleGuard(address moduleGuard)'),
  FunctionFragment.from('function setFallbackHandler(address handler)'),
]
const SAFE_SETTER_SELECTORS = SAFE_SETTERS.map((setter) => setter.selector)
const CALL = 0
const DELEGATE_CALL = 1
const PERMISSION_NONE = 0
const PERMISSION_ALWAYS = 2
const guardInterface = new Interface([
  `function configureImmediately(${POLICY_CONFIGURATION_TUPLE}[] configurations)`,
  `function applyConfiguration(${POLICY_CONFIGURATION_TUPLE}[] configurations)`,
])
const safeInterface = new Interface(SAFE_SETTERS)

const multiSendCallOnly = getMultiSendCallOnlyDeployments({ version: '1.5.0', network: CHAIN_IDS.sepolia })
  ?.networkAddresses[CHAIN_IDS.sepolia]
if (!multiSendCallOnly) {
  throw new Error('No MultiSendCallOnly 1.5.0 deployment on Sepolia')
}

/** The MultiSendCallOnly of Safe 1.5.0 on Sepolia, the only one the wallet's first setup binds */
const MULTI_SEND_CALL_ONLY = [multiSendCallOnly].flat().map((address) => getAddress(address))

/** The USDC that `seedPolicySafe` sends to the Safe */
export const POLICY_SAFE_USDC_BALANCE = parseUnits('10', SEPOLIA_USDC.decimals)

export type TokenAllowlist = { token: string; recipients: string[] }

type Configuration = { target: string; selector: string; operation: number; policy: string; data: string }

/** The guard configuration of an ERC-20 allowlist, as the wallet builds it; `PERMISSION_NONE` revokes the recipients */
function configurationOf({ token, recipients }: TokenAllowlist, permission = PERMISSION_ALWAYS): Configuration {
  return {
    target: getAddress(token),
    selector: ERC20_TRANSFER_SELECTOR,
    operation: CALL,
    policy: ERC20_TRANSFER_POLICY,
    data: AbiCoder.defaultAbiCoder().encode(
      ['tuple(address recipient, uint8 permission)[]'],
      [recipients.map((recipient) => [getAddress(recipient), permission])],
    ),
  }
}

/** The rule of the wallet's first setup that lets the signers reject a transaction: the Safe calls itself with no data */
function rejectAccessOf(safe: string): Configuration {
  return { target: getAddress(safe), selector: REJECT_SELECTOR, operation: CALL, policy: ALLOW_POLICY, data: '0x' }
}

/** The configuration that deletes the rule of a call to `target` with `selector` */
function unbind(target: string, selector: string): Configuration {
  return { target: getAddress(target), selector, operation: CALL, policy: ZeroAddress, data: '0x' }
}

/** The wallet's first setup: the setter rule deletes, the token rule, MultiSend, reject, then the deny fallback */
function firstSetupOf(safe: string, allowlist: TokenAllowlist): Configuration[] {
  return [
    ...SAFE_SETTER_SELECTORS.map((selector) => unbind(safe, selector)),
    configurationOf(allowlist),
    ...MULTI_SEND_CALL_ONLY.map((target) => ({
      target,
      selector: MULTI_SEND_SELECTOR,
      operation: DELEGATE_CALL,
      policy: MULTI_SEND_POLICY,
      data: '0x',
    })),
    rejectAccessOf(safe),
    ...[CALL, DELEGATE_CALL].map((operation) => ({
      target: ZeroAddress,
      selector: FALLBACK_SELECTOR,
      operation,
      policy: DENY_POLICY,
      data: '0x',
    })),
  ]
}

const rootOf = (configurations: Configuration[]): string =>
  keccak256(AbiCoder.defaultAbiCoder().encode([`${POLICY_CONFIGURATION_TUPLE}[]`], [configurations]))

/** The root that the edit of an allowlist requests when it only adds `added` to a token: the change, not the result. */
export function changeRootOf(added: TokenAllowlist): string {
  return rootOf([configurationOf(added)])
}

/** The root that a removal requests: it deletes the token rule and lets the Safe take the guard off. */
export function removalRootOf(safe: string, allowlist: TokenAllowlist): string {
  return rootOf([
    configurationOf(allowlist, PERMISSION_NONE),
    unbind(allowlist.token, ERC20_TRANSFER_SELECTOR),
    ...SAFE_SETTER_SELECTORS.map((selector) => ({
      target: getAddress(safe),
      selector,
      operation: CALL,
      policy: ALLOW_POLICY,
      data: '0x',
    })),
  ])
}

/** Writes the guard and policy code on the fork where it is missing; parallel workers write the same code. */
async function installPolicyEngine(env: JourneyEnvironment): Promise<void> {
  await readChain(env, async (provider) => {
    for (const { address, code } of fixture.contracts) {
      if ((await provider.getCode(address)) === code) {
        continue
      }
      await provider.send('anvil_setCode', [address, code])
    }
  })
}

/** A Safe 1.5.0 with USDC and ETH, on a fork that has the guard and its policies */
export async function seedPolicySafe(
  journey: Journey,
  { owners, threshold }: { owners: OwnerName[]; threshold: number },
): Promise<SeededSafe> {
  await installPolicyEngine(journey.env)
  const safe = await seedSafe(journey, { owners, threshold, safeVersion: '1.5.0' })
  await seedTokenBalance(safe, { token: SEPOLIA_USDC, amount: POLICY_SAFE_USDC_BALANCE })
  await waitForNativeBalance(safe)
  return safe
}

/** The wallet's first setup in one Safe transaction; `cosigners` sign before the context signer executes it. */
export async function seedAllowlist(
  journey: Journey,
  safe: SeededSafe,
  allowlist: TokenAllowlist,
  { cosigners = [] }: { cosigners?: OwnerName[] } = {},
): Promise<void> {
  const { context } = safe
  const tokenCallbackHandler = getTokenCallbackHandlerDeployment({ version: '1.5.0', network: CHAIN_IDS.sepolia })
    ?.networkAddresses[CHAIN_IDS.sepolia]
  if (!tokenCallbackHandler) {
    throw new Error('No TokenCallbackHandler 1.5.0 deployment on Sepolia')
  }
  let setup = await context.safe.createTransaction({
    transactions: [
      {
        to: POLICY_GUARD,
        value: '0',
        data: guardInterface.encodeFunctionData('configureImmediately', [firstSetupOf(safe.address, allowlist)]),
      },
      { to: safe.address, value: '0', data: safeInterface.encodeFunctionData('setGuard', [POLICY_GUARD]) },
      { to: safe.address, value: '0', data: safeInterface.encodeFunctionData('setModuleGuard', [POLICY_GUARD]) },
      {
        to: safe.address,
        value: '0',
        data: safeInterface.encodeFunctionData('setFallbackHandler', [tokenCallbackHandler]),
      },
    ],
    onlyCalls: true,
  })
  for (const cosigner of cosigners) {
    const { safe: signer } = await openSafe(journey.env, journey.owners[cosigner], safe.address)
    setup = await signer.signTransaction(setup)
  }
  await readChain(context.env, (provider) => executeTransaction({ ...context, provider }, setup))
  await registerAllowlist(safe, { allowlist })
}

/** Proposes the apply of an edit that adds `added`, at the next nonce, signed by the context signer, and waits until it is queued. */
export async function seedQueuedApply(safe: SeededSafe, added: TokenAllowlist): Promise<QueuedTransaction> {
  return seedQueuedTransaction(safe, {
    nonce: await safe.context.safe.getNonce(),
    transactions: [
      {
        to: POLICY_GUARD,
        value: '0',
        data: guardInterface.encodeFunctionData('applyConfiguration', [[configurationOf(added)]]),
      },
    ],
  })
}

type RootRegistration = { root: string; readyAt: number; status: 'PENDING' | 'APPLIED' | 'INVALIDATED' }

type Rule = { target: string; selector: string; kind: 'ERC20_TRANSFER' | 'ALLOW'; policy: string; state: unknown }

/** The rule that lets the Safe call itself with `selector` */
function allowRuleOf(safe: string, selector: string): Rule {
  return { target: getAddress(safe), selector, kind: 'ALLOW', policy: ALLOW_POLICY, state: null }
}

async function registerRules(safe: SeededSafe, rules: Rule[], roots: RootRegistration[]): Promise<void> {
  const chainId = Number(CHAIN_IDS.sepolia)
  const safeAddress = getAddress(safe.address)
  await registerGuardPolicies(
    safe.context.env,
    { chainId, safe: safeAddress },
    {
      GuardPolicyBinding: rules.map((rule) => ({
        chainId,
        safe: safeAddress,
        guard: POLICY_GUARD,
        operation: 'CALL',
        ...rule,
      })),
      ConfigurationRoot: roots.map(({ root, readyAt, status }) => ({
        chainId,
        safe: safeAddress,
        guard: POLICY_GUARD,
        root,
        readyAt: String(readyAt),
        expiresAt: String(readyAt + ROOT_EXPIRY_SECONDS),
        status,
      })),
    },
  )
}

/** Replaces what the indexer reports for the Safe with `allowlist`, the first setup's reject rule and `roots`. */
export async function registerAllowlist(
  safe: SeededSafe,
  { allowlist, roots = [] }: { allowlist: TokenAllowlist; roots?: RootRegistration[] },
): Promise<void> {
  const tokenRule: Rule = {
    target: getAddress(allowlist.token),
    selector: ERC20_TRANSFER_SELECTOR,
    kind: 'ERC20_TRANSFER',
    policy: ERC20_TRANSFER_POLICY,
    state: {
      recipients: allowlist.recipients.map((recipient) => ({ account: getAddress(recipient), permission: 'ALWAYS' })),
    },
  }
  await registerRules(safe, [tokenRule, allowRuleOf(safe.address, REJECT_SELECTOR)], roots)
}

/** Replaces what the indexer reports for the Safe with the rules that an applied removal leaves, and `roots`. */
export async function registerAppliedRemoval(
  safe: SeededSafe,
  { roots }: { roots: RootRegistration[] },
): Promise<void> {
  const selectors = [REJECT_SELECTOR, ...SAFE_SETTER_SELECTORS]
  await registerRules(
    safe,
    selectors.map((selector) => allowRuleOf(safe.address, selector)),
    roots,
  )
}
