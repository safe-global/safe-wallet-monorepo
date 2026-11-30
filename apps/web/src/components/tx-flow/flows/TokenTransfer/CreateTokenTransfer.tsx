import { useVisibleTokens } from '@/components/tx-flow/flows/TokenTransfer/utils'
import { useSafeScope } from '@safe-global/views/components/tx-flow/safe-scope/context'
import { type ReactElement, useContext, useEffect, useMemo, useState } from 'react'
import { type Balance } from '@safe-global/store/gateway/AUTO_GENERATED/balances'
import { FormProvider, useFieldArray, useForm, useWatch } from 'react-hook-form'

import {
  Alert,
  AlertTitle,
  AlertDescription,
  AlertAction,
  AlertSeverityIcon,
} from '@safe-global/views/components/ui/alert'
import { Button } from '@safe-global/views/components/ui/button'
import { Separator } from '@safe-global/views/components/ui/separator'
import { Link } from '@safe-global/views/components/ui/link'
import { Typography } from '@safe-global/views/components/ui/typography'
import { X as CloseIcon } from 'lucide-react'
import TokenIcon from '@/components/common/TokenIcon'
import AddIcon from '@/public/images/common/add.svg'
import {
  type MultiTokenTransferParams,
  TokenTransferFields,
  MultiTokenTransferFields,
  TokenTransferType,
  MultiTransfersFields,
} from '@safe-global/views/components/tx-flow/flows/TokenTransfer/types'
import TxCard, { TxCardActions } from '@safe-global/views/components/tx-flow/common/TxCard'
import { formatVisualAmount } from '@safe-global/utils/utils/formatters'
import commonCss from '@safe-global/views/components/tx-flow/common/styles.module.css'
import { SafeTxContext } from '@safe-global/views/components/tx-flow/SafeTxContext'
import { useHasPermission } from '@/permissions/hooks/useHasPermission'
import { Permission } from '@/permissions/config'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import RecipientRow from './RecipientRow'
import { SafeAppsName } from '@/config/constants'
import { useRemoteSafeApps } from '@/hooks/safe-apps/useRemoteSafeApps'
import CSVAirdropAppModal from './CSVAirdropAppModal'
import { InsufficientFundsValidationError } from '@/components/common/TokenAmountInput'
import { useHasFeature } from '@/hooks/useChains'
import useSafeInfo from '@/hooks/useSafeInfo'
import { isPolicyGuardOnChain } from '@/features/policy-guard/public/services/policyEngineDeployments'
import Track from '@/components/common/Track'
import { MODALS_EVENTS } from '@/services/analytics/events/modals'
import { FEATURES } from '@safe-global/utils/utils/chains'
import { TxFlowContext, type TxFlowContextType } from '../../TxFlowProvider'
import { useNoFeeCampaignEligibility } from '@/features/no-fee-campaign/public/hooks/useNoFeeCampaignEligibility'
import { useIsNoFeeCampaignEnabled } from '@/features/no-fee-campaign/public/hooks/useIsNoFeeCampaignEnabled'
import { useSafeShieldForDraftTx, useSafeShieldForRecipients } from '@/features/safe-shield/public/hooks/useSafeShield'
import { createMultiTokenTransferParams } from '@/services/tx/tokenTransferParams'
import { createMultiSendCallOnlyTx } from '@/services/tx/tx-sender/create'
import useAsync from '@safe-global/utils/hooks/useAsync'
import { isAddress } from 'ethers'
import uniq from 'lodash/uniq'
import NoFeeCampaignTransactionCard from '@/features/no-fee-campaign/public/components/NoFeeCampaignTransactionCard'

export const AutocompleteItem = (item: { tokenInfo: Balance['tokenInfo']; balance: string }): ReactElement => (
  <div className="flex items-center gap-2">
    <TokenIcon logoUri={item.tokenInfo.logoUri} key={item.tokenInfo.address} tokenSymbol={item.tokenInfo.symbol} />

    <div className="flex-1" data-testid="token-item">
      <Typography variant="paragraph-small" className="block whitespace-nowrap">
        {item.tokenInfo.name}
      </Typography>

      <Typography variant="paragraph-mini" className="block">
        {formatVisualAmount(item.balance, item.tokenInfo.decimals)} {item.tokenInfo.symbol}
      </Typography>
    </div>
  </div>
)

const MAX_RECIPIENTS = 5

export type CreateTokenTransferProps = {
  txNonce?: number
}

const CreateTokenTransfer = ({ txNonce }: CreateTokenTransferProps): ReactElement => {
  const scope = useSafeScope()
  // Spending limits are loaded for the Safe in the URL, not for a scoped one
  const disableSpendingLimit = txNonce !== undefined || !!scope
  const [csvAirdropModalOpen, setCsvAirdropModalOpen] = useState<boolean>(false)
  const [maxRecipientsInfo, setMaxRecipientsInfo] = useState<boolean>(false)
  const canCreateStandardTx = useHasPermission(Permission.CreateTransaction)
  const canCreateSpendingLimitTx = useHasPermission(Permission.CreateSpendingLimitTransaction)
  const { tokens: balancesItems } = useVisibleTokens()
  const { setNonce } = useContext(SafeTxContext)
  const [safeApps] = useRemoteSafeApps({ name: SafeAppsName.CSV })
  const isMassPayoutsEnabled = useHasFeature(FEATURES.MASS_PAYOUTS)
  const { onNext, data } = useContext(TxFlowContext) as TxFlowContextType<MultiTokenTransferParams>
  const { isEligible } = useNoFeeCampaignEligibility()
  const isNoFeeCampaignEnabled = useIsNoFeeCampaignEnabled()

  useEffect(() => {
    if (txNonce !== undefined) {
      setNonce(txNonce)
    }
  }, [setNonce, txNonce])

  const formMethods = useForm<MultiTokenTransferParams>({
    defaultValues: {
      ...data,
      [MultiTransfersFields.type]: disableSpendingLimit
        ? TokenTransferType.multiSig
        : canCreateSpendingLimitTx && !canCreateStandardTx
          ? TokenTransferType.spendingLimit
          : data?.type,
      recipients:
        data?.recipients.map(({ tokenAddress, ...rest }) => ({
          ...rest,
          [TokenTransferFields.tokenAddress]:
            canCreateSpendingLimitTx && !canCreateStandardTx
              ? tokenAddress || balancesItems[0]?.tokenInfo.address
              : tokenAddress,
        })) || [],
    },
    mode: 'onChange',
  })

  const { handleSubmit, control, watch, formState } = formMethods

  const hasInsufficientFunds = useMemo(
    () =>
      !!formState.errors.recipients &&
      formState.errors.recipients.some?.((item) => item?.amount?.message === InsufficientFundsValidationError),
    [formState],
  )

  const type = watch(MultiTransfersFields.type)

  const {
    fields: recipientFields,
    append,
    remove,
  } = useFieldArray({ control, name: MultiTokenTransferFields.recipients })

  const canAddMoreRecipients = useMemo(() => recipientFields.length < MAX_RECIPIENTS, [recipientFields])

  const addRecipient = (): void => {
    if (!canAddMoreRecipients) {
      setCsvAirdropModalOpen(true)
      return
    }

    if (recipientFields.length === 1) {
      setMaxRecipientsInfo(true)
    }

    append({
      recipient: '',
      tokenAddress: ZERO_ADDRESS,
      amount: '',
    })
  }

  const removeRecipient = (index: number): void => {
    if (recipientFields.length > 1) {
      remove(index)
    }
  }

  const csvAirdropAppUrl = safeApps?.[0]?.url

  const CsvAirdropLink = () => (
    <Link render={<button type="button" />} className="cursor-pointer" onClick={() => setCsvAirdropModalOpen(true)}>
      CSV Airdrop
    </Link>
  )

  const canBatch = isMassPayoutsEnabled && type === TokenTransferType.multiSig

  const recipientsWatched = useWatch({ control, name: MultiTokenTransferFields.recipients })
  const recipientAddresses = useMemo(
    () => uniq(recipientsWatched.map((recipient) => recipient.recipient).filter(Boolean)),
    [recipientsWatched],
  )

  useSafeShieldForRecipients(recipientAddresses)

  const { safe } = useSafeInfo()
  const isAllowlistEnabled = useHasFeature(FEATURES.POLICY_RECIPIENT_ALLOWLIST) === true
  // Only a Safe behind the policy guard needs the draft, for Safe Shield to check it against the guard's rules.
  const isGuardCheckNeeded = isAllowlistEnabled && isPolicyGuardOnChain(safe.chainId, safe.guard?.value)
  const transfers = useMemo(
    () =>
      isGuardCheckNeeded
        ? createMultiTokenTransferParams(
            recipientsWatched.filter((recipient) => isAddress(recipient.recipient) && Number(recipient.amount) > 0),
            balancesItems,
          )
        : [],
    [isGuardCheckNeeded, recipientsWatched, balancesItems],
  )
  const [draftTx] = useAsync(() => {
    if (!transfers.length || (scope && !scope.sdk)) return
    return createMultiSendCallOnlyTx(transfers, scope)
  }, [transfers, scope])

  useSafeShieldForDraftTx(draftTx)

  return (
    <TxCard>
      <FormProvider {...formMethods}>
        <form onSubmit={handleSubmit(onNext)} className={commonCss.form}>
          <div className="flex flex-col gap-6">
            <div className="flex flex-col gap-16">
              {recipientFields.map((field, index) => (
                <RecipientRow
                  key={field.id}
                  removable={recipientFields.length > 1}
                  fieldArray={{ name: MultiTokenTransferFields.recipients, index }}
                  remove={removeRecipient}
                  disableSpendingLimit={disableSpendingLimit || recipientFields.length > 1}
                />
              ))}
            </div>

            {canBatch && (
              <>
                <div className="flex flex-row items-center justify-between">
                  <Track {...MODALS_EVENTS.ADD_RECIPIENT}>
                    <Button
                      data-testid="add-recipient-btn"
                      variant="ghost"
                      size="lg"
                      onClick={addRecipient}
                      disabled={!canAddMoreRecipients}
                    >
                      <AddIcon className="size-4" />
                      Add recipient
                    </Button>
                  </Track>
                  <Typography
                    data-testid="recipients-count"
                    variant="paragraph-small"
                    className={
                      canAddMoreRecipients ? 'text-[var(--color-primary-main)]' : 'text-[var(--color-error-main)]'
                    }
                  >{`${recipientFields.length}/${MAX_RECIPIENTS}`}</Typography>
                </div>

                {isEligible && isNoFeeCampaignEnabled && <NoFeeCampaignTransactionCard />}

                {hasInsufficientFunds && (
                  <Alert data-testid="insufficient-balance-error" variant="destructive" outlined={false}>
                    <AlertSeverityIcon variant="destructive" />
                    <AlertTitle>Insufficient balance</AlertTitle>
                    <AlertDescription>
                      The total amount assigned to all recipients exceeds your available balance. Please adjust the
                      amounts you want to send.
                    </AlertDescription>
                  </Alert>
                )}

                {canAddMoreRecipients && maxRecipientsInfo && !!csvAirdropAppUrl && (
                  <Alert data-testid="csv-airdrop-hint" variant="info">
                    <AlertSeverityIcon variant="info" />
                    <AlertDescription>
                      If you want to add more than {MAX_RECIPIENTS} recipients, use <CsvAirdropLink />
                    </AlertDescription>
                    <AlertAction>
                      <Button
                        aria-label="close"
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => setMaxRecipientsInfo(false)}
                      >
                        <CloseIcon />
                      </Button>
                    </AlertAction>
                  </Alert>
                )}

                {!canAddMoreRecipients && (
                  <Alert data-testid="max-recipients-reached" variant="warning" outlined={false}>
                    <AlertSeverityIcon variant="warning" />
                    <AlertDescription>
                      No more recipients can be added.
                      {!!csvAirdropAppUrl && (
                        <>
                          <br />
                          Please use <CsvAirdropLink />
                        </>
                      )}
                    </AlertDescription>
                  </Alert>
                )}

                {csvAirdropModalOpen && (
                  <CSVAirdropAppModal onClose={() => setCsvAirdropModalOpen(false)} appUrl={csvAirdropAppUrl} />
                )}
              </>
            )}

            <div>
              <Separator bleed="6" />

              <TxCardActions>
                <Button type="submit" size="submit" disabled={!formState.isValid}>
                  Next
                </Button>
              </TxCardActions>
            </div>
          </div>
        </form>
      </FormProvider>
    </TxCard>
  )
}

export default CreateTokenTransfer
