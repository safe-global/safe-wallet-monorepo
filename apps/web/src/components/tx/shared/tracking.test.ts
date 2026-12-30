import type { Mock } from 'vitest'
import { getGasPaymentSource, trackTxEvents } from './tracking'
import { trackEvent } from '@/services/analytics'
import { MixpanelEventParams } from '@/services/analytics/mixpanel-events'
import { TX_EVENTS, TX_TYPES } from '@/services/analytics/events/transactions'
import type { TransactionDetails } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'

vi.mock('@/services/analytics', async () => ({
  ...(await vi.importActual('@/services/analytics')),
  trackEvent: vi.fn(),
}))

const mockTrackEvent = trackEvent as Mock

// Note: The "Execute" button in the queue (ExecuteTxButton) only tracks to GA via gtmTrack().
// Mixpanel events are sent here:
// - "Transaction Submitted" when isCreation = true (GRO-119)
// - "Transaction Executed" when isExecuted = true (GRO-120)
describe('trackTxEvents', () => {
  beforeEach(() => {
    mockTrackEvent.mockClear()
  })

  const baseDetails = {
    txInfo: {
      type: 'Transfer',
      transferInfo: {
        type: 'NATIVE_COIN',
        value: '1000000000000000000',
      },
    },
    txStatus: 'SUCCESS',
  } as unknown as TransactionDetails

  describe('when transaction is SUBMITTED (isCreation = true)', () => {
    it('should track creation event with Mixpanel properties including threshold', () => {
      trackTxEvents(
        baseDetails,
        true, // isCreation
        false, // isExecuted
        false, // isRoleExecution
        false, // isProposerCreation
        false, // isParentSigner
        undefined, // origin
        false, // isMassPayout
        2, // threshold
      )

      expect(mockTrackEvent).toHaveBeenCalledTimes(1)
      expect(mockTrackEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          action: TX_EVENTS.CREATE.action,
        }),
        {
          [MixpanelEventParams.TRANSACTION_TYPE]: TX_TYPES.transfer_token,
          [MixpanelEventParams.THRESHOLD]: 2,
        },
      )
    })

    it('should track creation event without threshold if not provided', () => {
      trackTxEvents(
        baseDetails,
        true, // isCreation
        false, // isExecuted
        false, // isRoleExecution
        false, // isProposerCreation
        false, // isParentSigner
        undefined, // origin
        false, // isMassPayout
        undefined, // threshold
      )

      expect(mockTrackEvent).toHaveBeenCalledTimes(1)
      expect(mockTrackEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          action: TX_EVENTS.CREATE.action,
        }),
        {
          [MixpanelEventParams.TRANSACTION_TYPE]: TX_TYPES.transfer_token,
        },
      )
    })

    it('should track both creation and execution when isCreation and isExecuted are both true', () => {
      trackTxEvents(
        baseDetails,
        true, // isCreation
        true, // isExecuted
        false, // isRoleExecution
        false, // isProposerCreation
        false, // isParentSigner
        undefined, // origin
        false, // isMassPayout
        1, // threshold
      )

      expect(mockTrackEvent).toHaveBeenCalledTimes(2)
      // First call: creation event with Mixpanel properties (Transaction Submitted)
      expect(mockTrackEvent).toHaveBeenNthCalledWith(
        1,
        expect.objectContaining({
          action: TX_EVENTS.CREATE.action,
        }),
        {
          [MixpanelEventParams.TRANSACTION_TYPE]: TX_TYPES.transfer_token,
          [MixpanelEventParams.THRESHOLD]: 1,
        },
      )
      // Second call: execution event with Mixpanel properties (Transaction Executed)
      expect(mockTrackEvent).toHaveBeenNthCalledWith(
        2,
        expect.objectContaining({
          action: TX_EVENTS.EXECUTE.action,
        }),
        {
          [MixpanelEventParams.TRANSACTION_TYPE]: TX_TYPES.transfer_token,
          [MixpanelEventParams.THRESHOLD]: 1,
        },
      )
    })
  })

  describe('when transaction is EXECUTED (isExecuted = true, isCreation = false)', () => {
    it('should track execution event with Mixpanel properties including threshold', () => {
      trackTxEvents(
        baseDetails,
        false, // isCreation
        true, // isExecuted
        false, // isRoleExecution
        false, // isProposerCreation
        false, // isParentSigner
        undefined, // origin
        false, // isMassPayout
        2, // threshold
      )

      expect(mockTrackEvent).toHaveBeenCalledTimes(1)
      expect(mockTrackEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          action: TX_EVENTS.EXECUTE.action,
        }),
        {
          [MixpanelEventParams.TRANSACTION_TYPE]: TX_TYPES.transfer_token,
          [MixpanelEventParams.THRESHOLD]: 2,
        },
      )
    })

    it('should track execution event without threshold if not provided', () => {
      trackTxEvents(
        baseDetails,
        false, // isCreation
        true, // isExecuted
        false, // isRoleExecution
        false, // isProposerCreation
        false, // isParentSigner
        undefined, // origin
        false, // isMassPayout
        undefined, // threshold
      )

      expect(mockTrackEvent).toHaveBeenCalledTimes(1)
      expect(mockTrackEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          action: TX_EVENTS.EXECUTE.action,
        }),
        {
          [MixpanelEventParams.TRANSACTION_TYPE]: TX_TYPES.transfer_token,
        },
      )
    })
  })

  describe('when transaction is CONFIRMED (isCreation = false, isExecuted = false)', () => {
    it('should track confirmation event without Mixpanel properties', () => {
      trackTxEvents(
        baseDetails,
        false, // isCreation
        false, // isExecuted
        false, // isRoleExecution
        false, // isProposerCreation
        false, // isParentSigner
        undefined, // origin
        false, // isMassPayout
        2, // threshold (should be ignored for confirmations)
      )

      expect(mockTrackEvent).toHaveBeenCalledTimes(1)
      expect(mockTrackEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          action: TX_EVENTS.CONFIRM.action,
        }),
      )
      // Should NOT include Mixpanel properties for confirmation
      expect(mockTrackEvent).not.toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({
          [MixpanelEventParams.THRESHOLD]: expect.anything(),
        }),
      )
    })
  })

  describe('creation variants (Transaction Submitted)', () => {
    it('should track CREATE_VIA_PARENT with Mixpanel properties when isParentSigner is true', () => {
      trackTxEvents(
        baseDetails,
        true, // isCreation
        false, // isExecuted
        false, // isRoleExecution
        false, // isProposerCreation
        true, // isParentSigner
        undefined, // origin
        false, // isMassPayout
        3, // threshold
      )

      expect(mockTrackEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          action: TX_EVENTS.CREATE_VIA_PARENT.action,
        }),
        expect.objectContaining({
          [MixpanelEventParams.THRESHOLD]: 3,
          [MixpanelEventParams.TRANSACTION_TYPE]: TX_TYPES.transfer_token,
        }),
      )
    })

    it('should track CREATE_VIA_ROLE with Mixpanel properties when isRoleExecution is true', () => {
      trackTxEvents(
        baseDetails,
        true, // isCreation
        false, // isExecuted
        true, // isRoleExecution
        false, // isProposerCreation
        false, // isParentSigner
        undefined, // origin
        false, // isMassPayout
        1, // threshold
      )

      expect(mockTrackEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          action: TX_EVENTS.CREATE_VIA_ROLE.action,
        }),
        expect.objectContaining({
          [MixpanelEventParams.THRESHOLD]: 1,
          [MixpanelEventParams.TRANSACTION_TYPE]: TX_TYPES.transfer_token,
        }),
      )
    })

    it('should track CREATE_VIA_PROPOSER with Mixpanel properties when isProposerCreation is true', () => {
      trackTxEvents(
        baseDetails,
        true, // isCreation
        false, // isExecuted
        false, // isRoleExecution
        true, // isProposerCreation
        false, // isParentSigner
        undefined, // origin
        false, // isMassPayout
        2, // threshold
      )

      expect(mockTrackEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          action: TX_EVENTS.CREATE_VIA_PROPOSER.action,
        }),
        expect.objectContaining({
          [MixpanelEventParams.THRESHOLD]: 2,
          [MixpanelEventParams.TRANSACTION_TYPE]: TX_TYPES.transfer_token,
        }),
      )
    })
  })

  describe('gasPaymentSource property', () => {
    it('attaches Gas Payment Source to creation event when provided', () => {
      trackTxEvents(
        baseDetails,
        true, // isCreation
        false, // isExecuted
        false,
        false,
        false,
        undefined,
        false,
        2,
        'safe',
      )

      expect(mockTrackEvent).toHaveBeenCalledWith(
        expect.objectContaining({ action: TX_EVENTS.CREATE.action }),
        expect.objectContaining({
          [MixpanelEventParams.GAS_PAYMENT_SOURCE]: 'safe',
        }),
      )
    })

    it('attaches Gas Payment Source to execution event when provided', () => {
      trackTxEvents(
        baseDetails,
        false, // isCreation
        true, // isExecuted
        false,
        false,
        false,
        undefined,
        false,
        2,
        'signing_wallet',
      )

      expect(mockTrackEvent).toHaveBeenCalledWith(
        expect.objectContaining({ action: TX_EVENTS.EXECUTE.action }),
        expect.objectContaining({
          [MixpanelEventParams.GAS_PAYMENT_SOURCE]: 'signing_wallet',
        }),
      )
    })

    it('attaches Gas Payment Source to both events when isCreation and isExecuted are both true', () => {
      trackTxEvents(baseDetails, true, true, false, false, false, undefined, false, 1, 'safe')

      expect(mockTrackEvent).toHaveBeenNthCalledWith(
        1,
        expect.objectContaining({ action: TX_EVENTS.CREATE.action }),
        expect.objectContaining({ [MixpanelEventParams.GAS_PAYMENT_SOURCE]: 'safe' }),
      )
      expect(mockTrackEvent).toHaveBeenNthCalledWith(
        2,
        expect.objectContaining({ action: TX_EVENTS.EXECUTE.action }),
        expect.objectContaining({ [MixpanelEventParams.GAS_PAYMENT_SOURCE]: 'safe' }),
      )
    })

    it('omits Gas Payment Source when arg is undefined', () => {
      trackTxEvents(baseDetails, true, false, false, false, false, undefined, false, 2)

      expect(mockTrackEvent).toHaveBeenCalledWith(
        expect.objectContaining({ action: TX_EVENTS.CREATE.action }),
        expect.not.objectContaining({
          [MixpanelEventParams.GAS_PAYMENT_SOURCE]: expect.anything(),
        }),
      )
    })
  })

  describe('gasPaymentOption property', () => {
    it('attaches Gas Payment Option to the execution event when provided', () => {
      trackTxEvents(baseDetails, false, true, false, false, false, undefined, false, 2, undefined, 'SUBSCRIPTION')

      expect(mockTrackEvent).toHaveBeenCalledWith(
        expect.objectContaining({ action: TX_EVENTS.EXECUTE.action }),
        expect.objectContaining({ [MixpanelEventParams.GAS_PAYMENT_OPTION]: 'SUBSCRIPTION' }),
      )
    })

    it('omits Gas Payment Option when arg is undefined', () => {
      trackTxEvents(baseDetails, false, true, false, false, false, undefined, false, 2)

      expect(mockTrackEvent).toHaveBeenCalledWith(
        expect.objectContaining({ action: TX_EVENTS.EXECUTE.action }),
        expect.not.objectContaining({ [MixpanelEventParams.GAS_PAYMENT_OPTION]: expect.anything() }),
      )
    })
  })

  describe('Workspace Pro property', () => {
    it.each([true, false])('attaches Workspace Pro %s to the creation event', (isWorkspacePro) => {
      trackTxEvents(
        baseDetails,
        true,
        false,
        false,
        false,
        false,
        undefined,
        false,
        2,
        undefined,
        undefined,
        isWorkspacePro,
      )

      expect(mockTrackEvent).toHaveBeenCalledWith(
        expect.objectContaining({ action: TX_EVENTS.CREATE.action }),
        expect.objectContaining({ [MixpanelEventParams.WORKSPACE_PRO]: isWorkspacePro }),
      )
    })

    it('omits Workspace Pro when it is unknown', () => {
      trackTxEvents(baseDetails, true, false, false, false, false, undefined, false, 2)

      expect(mockTrackEvent).toHaveBeenCalledWith(
        expect.objectContaining({ action: TX_EVENTS.CREATE.action }),
        expect.not.objectContaining({ [MixpanelEventParams.WORKSPACE_PRO]: expect.anything() }),
      )
    })
  })

  describe('execution variants (Transaction Executed)', () => {
    it('should track EXECUTE_VIA_PARENT with Mixpanel properties when isParentSigner is true', () => {
      trackTxEvents(
        baseDetails,
        false, // isCreation
        true, // isExecuted
        false, // isRoleExecution
        false, // isProposerCreation
        true, // isParentSigner
        undefined, // origin
        false, // isMassPayout
        3, // threshold
      )

      expect(mockTrackEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          action: TX_EVENTS.EXECUTE_VIA_PARENT.action,
        }),
        expect.objectContaining({
          [MixpanelEventParams.THRESHOLD]: 3,
        }),
      )
    })

    it('should track EXECUTE_VIA_ROLE with Mixpanel properties when isRoleExecution is true', () => {
      trackTxEvents(
        baseDetails,
        false, // isCreation
        true, // isExecuted
        true, // isRoleExecution
        false, // isProposerCreation
        false, // isParentSigner
        undefined, // origin
        false, // isMassPayout
        1, // threshold
      )

      expect(mockTrackEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          action: TX_EVENTS.EXECUTE_VIA_ROLE.action,
        }),
        expect.objectContaining({
          [MixpanelEventParams.THRESHOLD]: 1,
        }),
      )
    })
  })
})

describe('getGasPaymentSource', () => {
  const base = { isSafePaid: false, isExecuted: true, gasPaymentOption: undefined, isPayFromSafeChain: true }

  it('is the Safe when the payload refunds the gas, at any step and on any chain', () => {
    expect(getGasPaymentSource({ ...base, isSafePaid: true, isExecuted: false, isPayFromSafeChain: false })).toBe(
      'safe',
    )
    expect(getGasPaymentSource({ ...base, isSafePaid: true, gasPaymentOption: 'WALLET' })).toBe('safe')
  })

  it.each([
    ['WALLET', 'signing_wallet'],
    ['PAY_FROM_SAFE', 'safe'],
    ['FREE_DAILY_LIMIT', 'sponsored'],
    ['SUBSCRIPTION', 'sponsored'],
    ['NO_FEE_CAMPAIGN', 'sponsored'],
  ] as const)('at execution, maps the picked %s to %s on any chain', (gasPaymentOption, expected) => {
    expect(getGasPaymentSource({ ...base, gasPaymentOption, isPayFromSafeChain: false })).toBe(expected)
  })

  it('falls back to the signer where the Safe could pay, when nobody picked a payer', () => {
    expect(getGasPaymentSource({ ...base, isExecuted: false })).toBe('signing_wallet')
    expect(getGasPaymentSource(base)).toBe('signing_wallet')
  })

  it('is omitted where the Safe could not pay and nobody picked a payer', () => {
    expect(getGasPaymentSource({ ...base, isExecuted: false, isPayFromSafeChain: false })).toBeUndefined()
  })

  it('ignores the picked payer outside an execution', () => {
    expect(getGasPaymentSource({ ...base, isExecuted: false, gasPaymentOption: 'FREE_DAILY_LIMIT' })).toBe(
      'signing_wallet',
    )
  })
})
