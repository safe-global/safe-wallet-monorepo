import type { MetaTransactionData } from '@safe-global/types-kit'
import { fakerChecksummedAddress } from '@/tests/test-utils'
import { buildAllowlistConfigurations } from '@/features/policy-guard/public/services/allowlistConfigurations'
import { createAllowlistSetupTxs } from '@/features/policy-guard/public/services/createAllowlistSetupTxs'
import type { PolicyConfiguration } from '@/features/policy-guard/public/types'

type FirstSetup = {
  chainId: string
  safeAddress: string
  guardAddress: string
  configurations?: PolicyConfiguration[]
}

/** The calls the app builds for a Safe without a guard, by default for one token and one recipient. */
export const firstSetupCalls = ({ configurations, ...setup }: FirstSetup): MetaTransactionData[] =>
  createAllowlistSetupTxs({
    ...setup,
    guardState: { status: 'none' },
    configurations:
      configurations ??
      buildAllowlistConfigurations(setup.chainId, [
        { tokenAddress: fakerChecksummedAddress(), recipients: [fakerChecksummedAddress()] },
      ]),
  }).txs
