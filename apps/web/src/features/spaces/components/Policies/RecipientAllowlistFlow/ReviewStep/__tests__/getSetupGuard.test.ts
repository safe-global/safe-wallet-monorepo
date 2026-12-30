import { OperationType } from '@safe-global/types-kit'
import { getPolicyGuardsOnChain } from '@safe-global/utils/services/policy-guard/policyGuardDeployments'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import type { PolicyConfiguration } from '@/features/policy-guard/public/types'
import { FALLBACK_SELECTOR } from '@/features/policy-guard/public/services/fallbackAccess'
import { SET_GUARD_SELECTOR, SET_MODULE_GUARD_SELECTOR } from '@/features/policy-guard/public/services/guardExit'
import {
  getPolicyEngineAddress,
  getPolicyGuardAddress,
} from '@/features/policy-guard/public/services/policyEngineDeployments'
import {
  createFirstSetupTxs,
  createRequestConfigurationTx,
  getCallConfigurations,
} from '@/features/policy-guard/public/services/policyGuardEncoders'
import { fakerChecksummedAddress } from '@/tests/test-utils'
import { mockConfigurationRoot } from '../../../mocks/configurationRoot'
import { firstSetupCalls } from '../../../mocks/firstSetupCalls'
import { getSetupGuard } from '../getSetupGuard'

const CHAIN_ID = '11155111'
const SAFE = fakerChecksummedAddress()
const GUARD = getPolicyGuardAddress(CHAIN_ID) ?? ''
const OTHER_GUARD = getPolicyGuardsOnChain(CHAIN_ID).find(({ address }) => address !== GUARD)?.address ?? ''
const ALLOW_POLICY = getPolicyEngineAddress(CHAIN_ID, 'AllowPolicy') ?? ''
const MULTI_SEND_POLICY = getPolicyEngineAddress(CHAIN_ID, 'MultiSendPolicy') ?? ''
const MULTI_SEND_SELECTOR = '0x8d80ff0a'

type Access = Pick<PolicyConfiguration, 'target' | 'selector' | 'operation'>

const SET_GUARD: Access = { target: SAFE, selector: SET_GUARD_SELECTOR, operation: OperationType.Call }
const SET_MODULE_GUARD: Access = { target: SAFE, selector: SET_MODULE_GUARD_SELECTOR, operation: OperationType.Call }
const CALL_FALLBACK: Access = { target: ZERO_ADDRESS, selector: FALLBACK_SELECTOR, operation: OperationType.Call }
const DELEGATE_CALL_FALLBACK: Access = { ...CALL_FALLBACK, operation: OperationType.DelegateCall }
const otherContract = (operation: PolicyConfiguration['operation']): Access => ({
  target: fakerChecksummedAddress(),
  selector: MULTI_SEND_SELECTOR,
  operation,
})

const appSetup = firstSetupCalls({ chainId: CHAIN_ID, safeAddress: SAFE, guardAddress: GUARD })
const appRules = appSetup.flatMap((call) => getCallConfigurations(call) ?? [])

const setupWithRules = (configurations: PolicyConfiguration[]) =>
  createFirstSetupTxs({ safeAddress: SAFE, guardAddress: GUARD, configurations })

const isRuleFor = (rule: PolicyConfiguration, { target, selector, operation }: Access) =>
  rule.target === target && rule.selector === selector && rule.operation === operation

describe('getSetupGuard', () => {
  it('should return the guard, when the app built the setup', () => {
    expect(getSetupGuard(CHAIN_ID, SAFE, appSetup)).toBe(GUARD)
  })

  it.each([
    ['the allow policy for setGuard', ALLOW_POLICY, SET_GUARD],
    ['the allow policy for setModuleGuard', ALLOW_POLICY, SET_MODULE_GUARD],
    ['the allow policy as the call fallback', ALLOW_POLICY, CALL_FALLBACK],
    ['the allow policy as the delegate call fallback', ALLOW_POLICY, DELEGATE_CALL_FALLBACK],
    ['the allow policy for another contract', ALLOW_POLICY, otherContract(OperationType.DelegateCall)],
    ['an unknown policy', fakerChecksummedAddress(), otherContract(OperationType.Call)],
    ['the MultiSend policy for another contract', MULTI_SEND_POLICY, otherContract(OperationType.DelegateCall)],
  ])('should return nothing, when a rule sets %s', (_, policy, access) => {
    const calls = setupWithRules([...appRules, { ...access, policy, data: '0x' }])

    expect(getSetupGuard(CHAIN_ID, SAFE, calls)).toBeUndefined()
  })

  it('should return nothing, when the batch also requests a configuration', () => {
    const request = createRequestConfigurationTx(GUARD, mockConfigurationRoot())

    expect(getSetupGuard(CHAIN_ID, SAFE, [...appSetup, request])).toBeUndefined()
  })

  it('should return nothing, when the rules are set on another guard than the installed one', () => {
    const [{ data }, ...setters] = appSetup

    expect(getSetupGuard(CHAIN_ID, SAFE, [{ to: OTHER_GUARD, value: '0', data }, ...setters])).toBeUndefined()
  })

  it.each([
    ['setGuard', SET_GUARD],
    ['setModuleGuard', SET_MODULE_GUARD],
    ['the call fallback', CALL_FALLBACK],
    ['the delegate call fallback', DELEGATE_CALL_FALLBACK],
  ])('should return nothing, when the setup has no rule for %s', (_, access) => {
    const calls = setupWithRules(appRules.filter((rule) => !isRuleFor(rule, access)))

    expect(getSetupGuard(CHAIN_ID, SAFE, calls)).toBeUndefined()
  })
})
