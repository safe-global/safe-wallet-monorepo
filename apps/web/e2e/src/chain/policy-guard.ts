import type { Page } from '@playwright/test'
import { AbiCoder, Contract, getAddress, keccak256, toBeHex, zeroPadValue } from 'ethers'
import type { JourneyEnvironment } from '../fixtures/journey.fixture'
import { expect } from '../fixtures/test.fixture'
import { ERC20_TRANSFER_POLICY, POLICY_GUARD } from '../seed/policy-guard'
import { SEPOLIA_USDC } from '../seed/tokens'
import { readChain } from './local-provider'

// keccak256("guard_manager.guard.address") and keccak256("module_manager.module_guard.address") of Safe v1.5.0
const TRANSACTION_GUARD_SLOT = '0x4a204f620c8c5ccdca3fd54d003badd85ba500436a431f0cbda4f558c93c34c8'
const MODULE_GUARD_SLOT = '0xb104e0b93118902c651344349b610029d694cfdec91c589c91ebafbcd0289947'
const GUARD_ABI = [
  'function rootConfigured(address safe, bytes32 root) view returns (uint256)',
  'function EXPIRY() view returns (uint256)',
]
// SafePolicyGuard keeps `rootConfigured` in this storage slot, as a mapping by Safe and then by root
const ROOT_CONFIGURED_SLOT = 3
const EXPIRED_FOR_SECONDS = 3_600
const ERC20_TRANSFER_POLICY_ABI = [
  'function getRecipientPermission(address policyGuard, address safe, address token, address recipient) view returns (uint8)',
]

export type GuardSlots = { transactionGuard: string; moduleGuard: string }

type ConfigurationRequest = { guard: string; safe: string; root: string }

/** ERC20TransferPolicy's `Permission` enum */
export const RECIPIENT_PERMISSION = { NONE: 0, ONCE: 1, ALWAYS: 2 } as const

const addressInSlot = (word: string): string => getAddress(`0x${zeroPadValue(word, 32).slice(-40)}`)

/** The guards in the Safe's transaction and module guard slots; the zero address where a slot is empty. */
export function readGuardSlots(env: JourneyEnvironment, safe: string): Promise<GuardSlots> {
  return readChain(env, async (provider) => {
    const [transactionGuard, moduleGuard] = await Promise.all([
      provider.getStorage(safe, TRANSACTION_GUARD_SLOT),
      provider.getStorage(safe, MODULE_GUARD_SLOT),
    ])
    return { transactionGuard: addressInSlot(transactionGuard), moduleGuard: addressInSlot(moduleGuard) }
  })
}

/** In unix seconds; zero when `root` was never requested, or once it is applied or invalidated. */
export function readConfigurationRequest(
  env: JourneyEnvironment,
  { guard, safe, root }: ConfigurationRequest,
): Promise<number> {
  return readChain(env, async (provider) => {
    const readyAt: bigint = await new Contract(guard, GUARD_ABI, provider).getFunction('rootConfigured')(safe, root)
    return Number(readyAt)
  })
}

/** Waits until the guard holds the request of `root`; returns its ready time. */
export async function waitForConfigurationRequest(
  env: JourneyEnvironment,
  request: ConfigurationRequest,
): Promise<number> {
  await expect
    .poll(() => readConfigurationRequest(env, request), { message: `The guard holds no request of ${request.root}` })
    .toBeGreaterThan(0)
  return readConfigurationRequest(env, request)
}

/** Dates the request of `root` back until it expired an hour ago, as every worker shares the fork's clock; returns its ready time. */
export function expireConfigurationRequest(
  env: JourneyEnvironment,
  { guard, safe, root }: ConfigurationRequest,
): Promise<number> {
  return readChain(env, async (provider) => {
    const contract = new Contract(guard, GUARD_ABI, provider)
    const requested: bigint = await contract.getFunction('rootConfigured')(safe, root)
    const expiry: bigint = await contract.getFunction('EXPIRY')()
    const now = Math.floor(Date.now() / 1000)
    const readyAt = Math.min(Number(requested), now) - Number(expiry) - EXPIRED_FOR_SECONDS
    const coder = AbiCoder.defaultAbiCoder()
    const requestsOfSafe = keccak256(coder.encode(['address', 'uint256'], [safe, ROOT_CONFIGURED_SLOT]))
    const slot = keccak256(coder.encode(['bytes32', 'bytes32'], [root, requestsOfSafe]))
    await provider.send('anvil_setStorageAt', [guard, slot, toBeHex(readyAt, 32)])
    const stored: bigint = await contract.getFunction('rootConfigured')(safe, root)
    if (Number(stored) !== readyAt) {
      throw new Error(`SafePolicyGuard does not keep the request of ${root} in that slot`)
    }
    return readyAt
  })
}

/** What the guard's ERC20TransferPolicy lets the Safe do when it sends `token` to `recipient`. */
function readRecipientPermission(
  env: JourneyEnvironment,
  {
    policy,
    guard,
    safe,
    token,
    recipient,
  }: { policy: string; guard: string; safe: string; token: string; recipient: string },
): Promise<number> {
  return readChain(env, async (provider) => {
    const contract = new Contract(policy, ERC20_TRANSFER_POLICY_ABI, provider)
    const permission: bigint = await contract.getFunction('getRecipientPermission')(guard, safe, token, recipient)
    return Number(permission)
  })
}

/** What the guard's ERC20TransferPolicy lets the Safe do when it sends USDC to `recipient`. */
export function readUsdcPermission(env: JourneyEnvironment, safe: string, recipient: string): Promise<number> {
  return readRecipientPermission(env, {
    policy: ERC20_TRANSFER_POLICY,
    guard: POLICY_GUARD,
    token: SEPOLIA_USDC.address,
    safe,
    recipient,
  })
}

/** Every worker shares the fork, so this only ever moves its clock forward. */
function mineBlockAt(env: JourneyEnvironment, timestamp: number): Promise<void> {
  return readChain(env, async (provider) => {
    const latest = await provider.getBlock('latest')
    if (latest && latest.timestamp >= timestamp) {
      return
    }
    await provider.send('evm_setNextBlockTimestamp', [timestamp])
    await provider.send('evm_mine', [])
  })
}

/** Ends the guard's delay on the fork and in the app: mines a block at `readyAt` and sets the page's clock past it. */
export async function skipDelayUntil(env: JourneyEnvironment, page: Page, readyAt: number): Promise<void> {
  await mineBlockAt(env, readyAt)
  await page.clock.setSystemTime(new Date((readyAt + 1) * 1000))
}
