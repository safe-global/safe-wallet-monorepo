import type { ReactElement } from 'react'
import BlockedModulesWarning from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/BlockedModulesWarning'
import EthHashInfo from '@/components/common/EthHashInfo'
import { hasBlockedModules, type BlockedModules } from './utils/blockedModules'

type BlockedModulesNoticeProps = {
  chainId: string
  blockedModules: BlockedModules
}

/** Names what the allowlist blocks on the Safe; nothing when it blocks nothing. */
const BlockedModulesNotice = ({ chainId, blockedModules }: BlockedModulesNoticeProps): ReactElement | null =>
  hasBlockedModules(blockedModules) ? (
    <BlockedModulesWarning
      hasRecovery={blockedModules.hasRecovery}
      spendingLimitSymbols={blockedModules.spendingLimitTokens.map(({ symbol }) => symbol)}
      otherModules={blockedModules.otherModules.map(({ value, name }) => (
        <EthHashInfo
          key={value}
          address={value}
          name={name}
          chainId={chainId}
          showPrefix={false}
          showCopyButton
          hasExplorer
          showAddressTooltip
          avatarSize={24}
        />
      ))}
    />
  ) : null

export default BlockedModulesNotice
