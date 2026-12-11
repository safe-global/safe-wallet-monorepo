import { FEATURES } from '@safe-global/utils/utils/chains'
import { shortenAddress } from '@safe-global/utils/utils/formatters'
import { chainBuilder } from '@/tests/builders/chains'
import { multisigTransactionBuilder } from '@/tests/builders/queuedTransaction'
import { multisigExecutionDetailsBuilder } from '@/tests/builders/transactionDetails'
import { addressInfo } from './test-helpers'
import { getNote, getSummaryKey } from './modelSections'

const NOTES_CHAIN = chainBuilder()
  .with({ features: [FEATURES.TX_NOTES] })
  .build()

describe('getSummaryKey', () => {
  it('combines the status and the confirmations', () => {
    const tx = multisigTransactionBuilder().build()

    expect(getSummaryKey(tx)).toBe('AWAITING_CONFIRMATIONS:1')
  })

  it('leaves the confirmations empty for a transaction that is not a multisig one', () => {
    const tx = multisigTransactionBuilder().with({ executionInfo: null }).build()

    expect(getSummaryKey(tx)).toBe('AWAITING_CONFIRMATIONS:')
  })
})

describe('getNote', () => {
  const tx = multisigTransactionBuilder().with({ note: 'Pay the team' }).build()

  it('is empty when the chain has no notes', () => {
    const chain = chainBuilder().with({ features: [] }).build()

    expect(getNote({ tx, chain, resolveName: () => undefined })).toBeUndefined()
  })

  it('is empty without a note', () => {
    const noNote = multisigTransactionBuilder().with({ note: null }).build()

    expect(getNote({ tx: noNote, chain: NOTES_CHAIN, resolveName: () => undefined })).toBeUndefined()
  })

  it('names the delegate that proposed it before the proposer', () => {
    const execution = multisigExecutionDetailsBuilder()
      .with({ proposer: addressInfo('Proposer'), proposedByDelegate: addressInfo('Delegate') })
      .build()

    const note = getNote({ tx, chain: NOTES_CHAIN, execution, resolveName: () => undefined })

    expect(note?.author).toBe('Delegate')
  })

  it('prefers the resolved name and falls back to the short address', () => {
    const proposer = addressInfo()
    const execution = multisigExecutionDetailsBuilder().with({ proposer, proposedByDelegate: null }).build()

    expect(getNote({ tx, chain: NOTES_CHAIN, execution, resolveName: () => 'Treasury' })?.author).toBe('Treasury')
    expect(getNote({ tx, chain: NOTES_CHAIN, execution, resolveName: () => undefined })?.author).toBe(
      shortenAddress(proposer.value),
    )
  })

  it('has no author or date before the details load', () => {
    expect(getNote({ tx, chain: NOTES_CHAIN, resolveName: () => undefined })).toEqual({
      text: 'Pay the team',
      author: undefined,
      date: undefined,
    })
  })
})
