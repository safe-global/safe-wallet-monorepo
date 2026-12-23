import { useState, type ReactElement, type ReactNode } from 'react'
import { Code } from 'lucide-react'
import { OperationType, type MetaTransactionData } from '@safe-global/types-kit'
import { shortenAddress } from '@safe-global/utils/utils/formatters'
import { sameAddress } from '@safe-global/utils/utils/addresses'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@safe-global/views/components/ui/accordion'
import { Card, CardContent } from '@safe-global/views/components/ui/card'
import { Typography } from '@safe-global/views/components/ui/typography'
import { cn } from '@safe-global/views/utils/cn'
import {
  FALLBACK_TARGET_NAME,
  getRuleTitle,
  POLICY_GUARD_NAME,
  POLICY_LABELS,
  REJECT_RULE_DESCRIPTION,
  RULE_DELEGATE_CALL_LABEL,
  RULE_POLICY_LABEL,
  RULE_RECIPIENTS_LABEL,
  RULE_REVOKED_RECIPIENTS_LABEL,
  RULE_TARGET_LABEL,
  TOKEN_CALLBACK_HANDLER_NAME,
  UNKNOWN_ROOT_LABEL,
} from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'
import ConfigurationUnavailableAlert from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/ConfigurationUnavailableAlert'
import EthHashInfo from '@/components/common/EthHashInfo'
import { HexEncodedData } from '@/components/transactions/HexEncodedData'
import { generateDataRowValue, TxDataRow } from '@/components/transactions/TxDetails/Summary/TxDataRow'
import MethodCall from '@/components/transactions/TxDetails/TxData/DecodedData/MethodCall'
import { MultisendActionsHeader } from '@/components/transactions/TxDetails/TxData/DecodedData/Multisend'
import singleTxCss from '@/components/transactions/TxDetails/TxData/DecodedData/SingleTxDecoded/styles.module.css'
import type { PolicyConfiguration } from '@/features/policy-guard/public/types'
import { decodeErc20TransferPolicyData } from '@/features/policy-guard/public/services/allowlistConfigurations'
import { isFallbackAccess } from '@/features/policy-guard/public/services/fallbackAccess'
import { isTokenCallbackHandler } from '@/features/policy-guard/public/services/fallbackHandlers'
import { isPolicyGuardOnChain } from '@/features/policy-guard/public/services/policyEngineDeployments'
import {
  describeSetupCall,
  getCallConfigurations,
  getInvalidatedRoot,
  getRequestedRoot,
} from '@/features/policy-guard/public/services/policyGuardEncoders'
import { useStoredConfigurationRequest } from '../../hooks/useStoredConfigurationRequest'
import type { AllowlistAddressInfo } from '../hooks/useAllowlistAddressInfo'
import { getRuleKind, type RuleKind } from './ruleKind'

/** Reads the rules of a request, which its calldata lacks, from CGW by its root; 'quiet' shows no warning when CGW has none. */
export type RequestLookup = 'warn' | 'quiet'

type AllowlistSetupActionsProps = {
  chainId: string
  safeAddress: string
  calls: MetaTransactionData[]
  getConfigurations: (call: MetaTransactionData) => PolicyConfiguration[] | undefined
  getAddressInfo: (address: string) => AllowlistAddressInfo
  requestLookup?: RequestLookup
  /** Names the request that a root belongs to; with it, each `invalidateRoot` call shows its root. */
  describeRoot?: (root: string) => string | undefined
}

const nameSetterParam = (
  chainId: string,
  { name, value }: { name: string; value: string },
  getAddressInfo: (address: string) => AllowlistAddressInfo,
): AllowlistAddressInfo['name'] => {
  // Removing the guard sets the slot to the zero address, which isn't the guard
  if (sameAddress(value, ZERO_ADDRESS)) {
    return undefined
  }
  if (name !== 'handler') {
    return isPolicyGuardOnChain(chainId, value) ? POLICY_GUARD_NAME : getAddressInfo(value).name
  }
  return isTokenCallbackHandler(chainId, value) ? TOKEN_CALLBACK_HANDLER_NAME : getAddressInfo(value).name
}

const RuleAddress = ({ address, info }: { address: string; info: AllowlistAddressInfo }): ReactElement | null =>
  generateDataRowValue(address, 'address', true, { value: address, name: info.name, logoUri: info.logoUri })

const RuleRecipients = ({
  data,
  getAddressInfo,
}: {
  data: string
  getAddressInfo: (address: string) => AllowlistAddressInfo
}): ReactElement => {
  const { recipients, revoked } = decodeErc20TransferPolicyData(data)
  const rows = [
    {
      testId: 'rule-allowed-recipients',
      title: RULE_RECIPIENTS_LABEL,
      addresses: recipients.map(({ account }) => account),
    },
    { testId: 'rule-removed-recipients', title: RULE_REVOKED_RECIPIENTS_LABEL, addresses: revoked },
  ]

  return (
    <>
      {rows
        .filter(({ addresses }) => addresses.length > 0)
        .map(({ testId, title, addresses }) => (
          <TxDataRow key={testId} datatestid={testId} title={title}>
            <div className="flex flex-col gap-1">
              {addresses.map((address) => (
                <RuleAddress key={address} address={address} info={getAddressInfo(address)} />
              ))}
            </div>
          </TxDataRow>
        ))}
    </>
  )
}

const ActionRow = ({
  index,
  label,
  method,
  expanded,
  onExpandedChange,
  children,
}: {
  index: number
  label?: string
  method: string
  expanded: boolean
  onExpandedChange: (expanded: boolean) => void
  children: ReactNode
}): ReactElement => (
  <Accordion
    data-testid="action-accordion"
    value={expanded ? ['action'] : []}
    onValueChange={(value: string[]) => onExpandedChange(value.includes('action'))}
  >
    <AccordionItem value="action" className="border-0">
      <AccordionTrigger
        data-testid="action-item"
        nativeButton={false}
        render={<div />}
        className={cn(
          'flex min-h-12 items-center px-4 py-3',
          singleTxCss.groupedTrigger,
          expanded && singleTxCss.groupedTriggerOpen,
        )}
      >
        <div className={singleTxCss.summary}>
          <Code className="size-4 shrink-0 text-muted-foreground" />
          <span className={singleTxCss.summaryIndex}>{index + 1}</span>
          <Typography className={singleTxCss.summaryLabel}>
            {label ? `${label}: ` : ''}
            <b>{method}</b>
          </Typography>
        </div>
      </AccordionTrigger>

      <AccordionContent className="border-t border-border bg-card p-4">
        <div className="flex flex-col gap-2">{children}</div>
      </AccordionContent>
    </AccordionItem>
  </Accordion>
)

const PolicyRuleRows = ({
  configuration,
  index,
  count,
  kind,
  getAddressInfo,
}: {
  configuration: PolicyConfiguration
  index: number
  count: number
  kind: RuleKind
  getAddressInfo: (address: string) => AllowlistAddressInfo
}): ReactElement => (
  <div className="flex flex-col gap-1.5" data-testid="allowlist-rule">
    <Typography variant="paragraph-small-bold" as="div">
      {getRuleTitle(index, count)}
    </Typography>

    {kind === 'reject' && (
      <Typography variant="paragraph-small" color="muted" as="div">
        {REJECT_RULE_DESCRIPTION}
      </Typography>
    )}

    <TxDataRow title={RULE_POLICY_LABEL}>
      <Typography variant="paragraph-small" as="div" className="flex flex-wrap items-center gap-2">
        {POLICY_LABELS[kind]}
        {kind !== 'removal' && <span className="text-muted-foreground">{shortenAddress(configuration.policy)}</span>}
      </Typography>
    </TxDataRow>

    <TxDataRow title={RULE_TARGET_LABEL}>
      <div className="flex flex-col gap-0.5">
        <RuleAddress
          address={configuration.target}
          info={isFallbackAccess(configuration) ? { name: FALLBACK_TARGET_NAME } : getAddressInfo(configuration.target)}
        />
        {/* Indented past the 20px identicon and its gap, to the address text. */}
        <Typography variant="paragraph-small" color="muted" as="div" className="pl-7">
          <HexEncodedData hexData={configuration.selector} highlightFirstBytes={false} />
          {configuration.operation === OperationType.DelegateCall && ` · ${RULE_DELEGATE_CALL_LABEL}`}
        </Typography>
      </div>
    </TxDataRow>

    {(kind === 'erc20' || kind === 'erc20Revoke') && (
      <RuleRecipients data={configuration.data} getAddressInfo={getAddressInfo} />
    )}
  </div>
)

type CallActionProps = Omit<AllowlistSetupActionsProps, 'calls'> & {
  call: MetaTransactionData
  index: number
  expanded: boolean
  onExpandedChange: (expanded: boolean) => void
}

const CallAction = ({
  chainId,
  safeAddress,
  call,
  index,
  getConfigurations,
  getAddressInfo,
  requestLookup,
  describeRoot,
  expanded,
  onExpandedChange,
}: CallActionProps): ReactElement => {
  const described = describeSetupCall(call)
  const isCall = (call.operation ?? OperationType.Call) === OperationType.Call
  const isGuardCall = isCall && described?.target === 'guard' && isPolicyGuardOnChain(chainId, call.to)
  const isSafeSetter = isCall && described?.target === 'safe' && sameAddress(call.to, safeAddress)
  const description = isGuardCall || isSafeSetter ? described : undefined
  const given = isGuardCall ? getConfigurations(call) : undefined
  const root = isGuardCall && requestLookup && !given ? getRequestedRoot(call) : undefined
  const stored = useStoredConfigurationRequest({ chainId, safeAddress }, root)
  const configurations = given ?? (stored.configurations && getCallConfigurations(call, stored.configurations))
  const isUnavailable = !!root && !stored.isLoading && !configurations
  const invalidatedRoot = isGuardCall && describeRoot ? getInvalidatedRoot(call) : undefined
  const method = description?.method ?? call.data.slice(0, 10)
  const contractName = isGuardCall ? POLICY_GUARD_NAME : getAddressInfo(call.to).name

  return (
    <>
      {isUnavailable && requestLookup === 'warn' && (
        <div className="p-2">
          <ConfigurationUnavailableAlert />
        </div>
      )}

      <ActionRow
        index={index}
        label={isGuardCall ? POLICY_GUARD_NAME : undefined}
        method={method}
        expanded={expanded}
        onExpandedChange={onExpandedChange}
      >
        <div className="flex flex-col gap-4">
          <MethodCall contractAddress={call.to} contractName={contractName} method={method} />

          {configurations?.map((configuration, ruleIndex) => (
            <PolicyRuleRows
              key={`${ruleIndex}-${configuration.target}-${configuration.selector}-${configuration.operation}`}
              configuration={configuration}
              index={ruleIndex}
              count={configurations.length}
              kind={getRuleKind(chainId, configuration, safeAddress)}
              getAddressInfo={getAddressInfo}
            />
          ))}

          {invalidatedRoot && (
            <TxDataRow datatestid="invalidated-root" title={describeRoot?.(invalidatedRoot) ?? UNKNOWN_ROOT_LABEL}>
              <Typography variant="paragraph-small" as="div">
                <EthHashInfo
                  address={invalidatedRoot}
                  showAvatar={false}
                  showPrefix={false}
                  showName={false}
                  showCopyButton
                  showAddressTooltip
                />
              </Typography>
            </TxDataRow>
          )}

          {description?.param && (
            <TxDataRow title={description.param.name}>
              <RuleAddress
                address={description.param.value}
                info={{ name: nameSetterParam(chainId, description.param, getAddressInfo) }}
              />
            </TxDataRow>
          )}
        </div>
      </ActionRow>
    </>
  )
}

/** The app's Multisend rebuilt so the configuring call lists "Rule N of M", which the generic decoder can't. */
const AllowlistSetupActions = ({ calls, ...callProps }: AllowlistSetupActionsProps): ReactElement => {
  const [openMap, setOpenMap] = useState<Record<number, boolean>>()

  return (
    <div data-testid="allowlist-setup-actions">
      <MultisendActionsHeader setOpen={setOpenMap} amount={calls.length} compact />

      <Card variant="muted" size="none">
        <CardContent>
          <div className="p-2">
            <div className="flex flex-col divide-y divide-border overflow-hidden rounded-sm">
              {calls.map((call, index) => (
                <CallAction
                  key={index}
                  {...callProps}
                  call={call}
                  index={index}
                  expanded={openMap?.[index] ?? false}
                  onExpandedChange={(expanded) => setOpenMap((prev) => ({ ...prev, [index]: expanded }))}
                />
              ))}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

export default AllowlistSetupActions
