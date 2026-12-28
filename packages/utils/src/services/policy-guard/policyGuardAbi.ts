// Hand-written from SafePolicyGuard.sol until the WA-3034 artifact package is published
export const POLICY_CONFIGURATION_TUPLE =
  'tuple(address target, bytes4 selector, uint8 operation, address policy, bytes data)'

/** The guard functions that set its rules. */
export const POLICY_GUARD_CONFIGURATION_ABI = [
  `function configureImmediately(${POLICY_CONFIGURATION_TUPLE}[] configurations)`,
  'function requestConfiguration(bytes32 configureRoot)',
  'function invalidateRoot(bytes32 configureRoot)',
  `function applyConfiguration(${POLICY_CONFIGURATION_TUPLE}[] configurations)`,
] as const

export const POLICY_GUARD_ABI = [
  ...POLICY_GUARD_CONFIGURATION_ABI,
  'function DELAY() view returns (uint256)',
  'function getPolicy(address safe, address to, bytes data, uint8 operation) view returns (uint256 access, address policy)',
  'function checkTransaction(address to,uint256 value,bytes data,uint8 operation,uint256 safeTxGas,uint256 baseGas,uint256 gasPrice,address gasToken,address refundReceiver,bytes signatures,address msgSender)',
  // AccessDenied and PolicyReverted are policy verdicts; the rest refuse the transaction's shape.
  'error AccessDenied(address policy)',
  'error PolicyReverted(address policy, bytes reason)',
  'error NonZeroGasPrice()',
  'error NonZeroSafeTxGas()',
  'error GuardTargetDenied()',
  'error ModuleConfigurationDenied()',
  'error NotChecking()',
  'error CrossSafeCheck()',
  'error Reentrancy()',
] as const

/** The policies' errors, which the guard forwards inside PolicyReverted. */
export const POLICY_ERRORS_ABI = [
  'error Unauthorized()',
  'error InvalidTransfer()',
  'error InvalidSelector()',
  'error InvalidOperation()',
  'error InvalidMultiSend()',
  'error CalldataNotPermitted()',
  'error NoCosignerConfigured()',
  'error CoSignatureAlreadySpent()',
] as const
