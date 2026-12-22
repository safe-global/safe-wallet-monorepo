import type { TransactionDetails } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import { useCallback, useRef } from 'react'
import { MODALS_EVENTS } from '@/services/analytics/events/modals'
import { trackEvent } from '@/services/analytics'
import { MixpanelEventParams } from '@/services/analytics/mixpanel-events'
import { TX_EVENTS } from '@/services/analytics/events/transactions'
import { getTransactionTrackingType } from '@/services/analytics/tx-tracking'
import { isNestedConfirmationTxInfo } from '@/utils/transaction-guards'
import type { GasPayer } from '@/utils/gasPayment'

export type GasPaymentSource = 'safe' | 'signing_wallet' | 'sponsored'

/**
 * Who pays the gas, for the Gas Payment Source property:
 *   - a payload that refunds the gas is paid by the Safe, whatever the step;
 *   - at execution, the payer the user picked (a sponsored option means nobody in the Safe paid);
 *   - otherwise, where the Safe could pay, the signer — at signing, before anyone picks.
 */
export const getGasPaymentSource = ({
  isSafePaid,
  isExecuted,
  gasPaymentOption,
  isPayFromSafeChain,
}: {
  isSafePaid: boolean
  isExecuted: boolean
  gasPaymentOption: GasPayer | undefined
  isPayFromSafeChain: boolean
}): GasPaymentSource | undefined => {
  if (isSafePaid) {
    return 'safe'
  }
  if (isExecuted && gasPaymentOption) {
    if (gasPaymentOption === 'PAY_FROM_SAFE') {
      return 'safe'
    }
    return gasPaymentOption === 'WALLET' ? 'signing_wallet' : 'sponsored'
  }
  return isPayFromSafeChain ? 'signing_wallet' : undefined
}

function getCreationEvent(args: { isParentSigner: boolean; isRoleExecution: boolean; isProposerCreation: boolean }) {
  if (args.isParentSigner) {
    return TX_EVENTS.CREATE_VIA_PARENT
  }
  if (args.isRoleExecution) {
    return TX_EVENTS.CREATE_VIA_ROLE
  }
  if (args.isProposerCreation) {
    return TX_EVENTS.CREATE_VIA_PROPOSER
  }
  return TX_EVENTS.CREATE
}

function getConfirmationEvent(args: { isParentSigner: boolean; isNestedConfirmation: boolean }) {
  if (args.isParentSigner) {
    return TX_EVENTS.CONFIRM_VIA_PARENT
  }
  if (args.isNestedConfirmation) {
    return TX_EVENTS.CONFIRM_IN_PARENT
  }
  return TX_EVENTS.CONFIRM
}

function getExecutionEvent(args: { isParentSigner: boolean; isNestedConfirmation: boolean; isRoleExecution: boolean }) {
  if (args.isParentSigner) {
    return TX_EVENTS.EXECUTE_VIA_PARENT
  }
  if (args.isNestedConfirmation) {
    return TX_EVENTS.EXECUTE_IN_PARENT
  }
  if (args.isRoleExecution) {
    return TX_EVENTS.EXECUTE_VIA_ROLE
  }
  return TX_EVENTS.EXECUTE
}

export function trackTxEvents(
  details: TransactionDetails | undefined,
  isCreation: boolean,
  isExecuted: boolean,
  isRoleExecution: boolean,
  isProposerCreation: boolean,
  isParentSigner: boolean,
  origin?: string,
  isMassPayout: boolean = false,
  threshold?: number,
  gasPaymentSource?: GasPaymentSource,
  gasPaymentOption?: GasPayer,
  isWorkspacePro?: boolean,
) {
  const isNestedConfirmation = !!details && isNestedConfirmationTxInfo(details.txInfo)

  const creationEvent = getCreationEvent({ isParentSigner, isRoleExecution, isProposerCreation })
  const confirmationEvent = getConfirmationEvent({ isParentSigner, isNestedConfirmation })
  const executionEvent = getExecutionEvent({ isParentSigner, isNestedConfirmation, isRoleExecution })

  const txType = getTransactionTrackingType(details, origin, isMassPayout)

  // Build Mixpanel properties for events that need them
  const getMixpanelProperties = () => {
    const properties: Record<string, string | number | boolean | undefined> = {
      [MixpanelEventParams.TRANSACTION_TYPE]: txType,
    }
    if (threshold !== undefined) {
      properties[MixpanelEventParams.THRESHOLD] = threshold
    }
    if (gasPaymentSource !== undefined) {
      properties[MixpanelEventParams.GAS_PAYMENT_SOURCE] = gasPaymentSource
    }
    if (gasPaymentOption !== undefined) {
      properties[MixpanelEventParams.GAS_PAYMENT_OPTION] = gasPaymentOption
    }
    if (isWorkspacePro !== undefined) {
      properties[MixpanelEventParams.WORKSPACE_PRO] = isWorkspacePro
    }
    return properties
  }

  if (isCreation) {
    // Track "Transaction Submitted" to Mixpanel with properties
    trackEvent({ ...creationEvent, label: txType }, getMixpanelProperties())

    // If also executed immediately, track "Transaction Executed" with properties
    if (isExecuted) {
      trackEvent({ ...executionEvent, label: txType }, getMixpanelProperties())
    }
  } else if (isExecuted) {
    // Track "Transaction Executed" to Mixpanel with properties
    trackEvent({ ...executionEvent, label: txType }, getMixpanelProperties())
  } else {
    // Confirmation - no Mixpanel properties
    trackEvent({ ...confirmationEvent, label: txType })
  }
}

export function useTrackTimeSpent() {
  const startTime = useRef(Date.now())

  return useCallback(() => {
    const secondsElapsed = Math.round((Date.now() - startTime.current) / 1000)

    trackEvent({
      ...MODALS_EVENTS.RECEIPT_TIME_SPENT,
      label: secondsElapsed,
    })
  }, [startTime])
}
