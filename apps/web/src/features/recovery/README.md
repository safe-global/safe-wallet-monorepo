# Recovery Feature

Safe owners name a trusted address (the recoverer) that can restore access to the account when the owners lose their keys. Recovery uses a [Zodiac Delay Modifier](https://github.com/gnosis/zodiac-modifier-delay) that the Safe enables as a module; the recoverer is a module of the Delay Modifier.

## Key concepts

- **Recoverer**: an address that can propose a recovery transaction.
- **Review window** (cooldown): the time that must pass before a proposal can be executed. Owners can cancel during it.
- **Expiration**: optional time after which a proposal can no longer be executed (0 = never expires).

## Contract calls

| Action                     | Who                       | Call                                                                                   |
| -------------------------- | ------------------------- | -------------------------------------------------------------------------------------- |
| Set up recovery            | Owners (Safe transaction) | Deploy the Delay Modifier, enable it on the Safe, enable the recoverer on the modifier |
| Propose recovery           | Recoverer                 | `execTransactionFromModule` on the Delay Modifier, which queues the owner change       |
| Execute after the cooldown | Anyone                    | `executeNextTx` on the Delay Modifier                                                  |
| Cancel a proposal          | Owners (Safe transaction) | `setTxNonce` on the Delay Modifier, which skips the proposal                           |
| Remove an expired proposal | Anyone                    | `skipExpired` on the Delay Modifier                                                    |

## Malicious proposals

The queue flags a proposal as malicious (`_isMaliciousRecovery` in `services/recovery-state.ts`) when it does not call the Safe itself, or when it is a MultiSend that is not the official MultiSendCallOnly deployment or that has a call to another address.

A recoverer is a single point of failure: one recoverer can take over the Safe after the cooldown if no owner cancels.

## References

- [Zodiac Delay Modifier](https://github.com/gnosis/zodiac-modifier-delay)
- [Safe Modules Documentation](https://docs.safe.global/safe-smart-account/modules)
- [Feature architecture](../../../docs/feature-architecture.md)
