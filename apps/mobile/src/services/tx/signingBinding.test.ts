import { faker } from '@faker-js/faker'
import { generateChecksummedAddress, generateSafeTxHash } from '@safe-global/test'
import type { DraftTx } from '@/src/store/draftTxSlice'
import type { SafeInfo } from '@/src/types/address'
import { generateDeclaredAttribution } from '@/src/tests/factories/declaredAttribution'
import { generateMultisigTxDetails, generateMultisigTxId } from '@/src/tests/factories/transaction'
import {
  assertSafeTxHashMatchesReview,
  getReviewedSafeTxHash,
  parseSafeTxId,
  ReviewedTxMismatchError,
} from './signingBinding'

const activeSafeOn = (chainId: string): SafeInfo => ({ address: generateChecksummedAddress(), chainId })

const draftFor = (safe: SafeInfo, safeTxHash: string): DraftTx => ({
  chainId: safe.chainId,
  safeAddress: safe.address,
  buildParams: { to: generateChecksummedAddress(), value: '0', data: '0x', nonce: 0 },
  safeTxHash,
  txDetails: generateMultisigTxDetails({ safeAddress: safe.address, safeTxHash }),
  declared: generateDeclaredAttribution(),
})

describe('parseSafeTxId', () => {
  it('reads the Safe address and safeTxHash from a multisig txId', () => {
    const safeAddress = generateChecksummedAddress()
    const safeTxHash = generateSafeTxHash()

    expect(parseSafeTxId(generateMultisigTxId(safeAddress, safeTxHash))).toEqual({ safeAddress, safeTxHash })
  })

  it('reads only the safeTxHash from a bare safeTxHash', () => {
    const safeTxHash = generateSafeTxHash()

    expect(parseSafeTxId(safeTxHash)).toEqual({ safeTxHash })
  })

  it.each([
    ['a uuid', faker.string.uuid()],
    ['a module transaction id', `module_${generateChecksummedAddress()}_${generateSafeTxHash()}`],
    ['a multisig id with an invalid address', `multisig_0x1234_${generateSafeTxHash()}`],
    ['a multisig id with a short hash', `multisig_${generateChecksummedAddress()}_0x1234`],
    [
      'a multisig id with extra segments',
      `${generateMultisigTxId(generateChecksummedAddress(), generateSafeTxHash())}_1`,
    ],
  ])('returns undefined for %s', (_, txId) => {
    expect(parseSafeTxId(txId)).toBeUndefined()
  })
})

describe('assertSafeTxHashMatchesReview', () => {
  it('accepts the reviewed hash in a different letter case', () => {
    const safeTxHash = `0x${faker.string.hexadecimal({ length: 64, prefix: '', casing: 'lower' })}`

    expect(() => assertSafeTxHashMatchesReview(safeTxHash, safeTxHash.toUpperCase().replace('0X', '0x'))).not.toThrow()
  })

  it('throws a review mismatch when the computed hash differs from the reviewed one', () => {
    expect(() => assertSafeTxHashMatchesReview(generateSafeTxHash(), generateSafeTxHash())).toThrow(
      ReviewedTxMismatchError,
    )
  })
})

describe('getReviewedSafeTxHash', () => {
  it('returns the txId hash when the txId, the reviewed details and the active Safe match', () => {
    const activeSafe = activeSafeOn('1')
    const safeTxHash = generateSafeTxHash()

    const result = getReviewedSafeTxHash({
      txId: generateMultisigTxId(activeSafe.address, safeTxHash),
      draft: undefined,
      reviewedTxDetails: generateMultisigTxDetails({ safeAddress: activeSafe.address, safeTxHash }),
      activeSafe,
    })

    expect(result).toBe(safeTxHash)
  })

  it('compares the txId Safe address case-insensitively', () => {
    const activeSafe = activeSafeOn('1')
    const safeTxHash = generateSafeTxHash()

    const result = getReviewedSafeTxHash({
      txId: generateMultisigTxId(activeSafe.address.toLowerCase(), safeTxHash),
      draft: undefined,
      reviewedTxDetails: generateMultisigTxDetails({ safeAddress: activeSafe.address, safeTxHash }),
      activeSafe,
    })

    expect(result).toBe(safeTxHash)
  })

  it('returns the hash of a bare safeTxHash txId whose reviewed details belong to the active Safe', () => {
    const activeSafe = activeSafeOn('1')
    const safeTxHash = generateSafeTxHash()

    const result = getReviewedSafeTxHash({
      txId: safeTxHash,
      draft: undefined,
      reviewedTxDetails: generateMultisigTxDetails({ safeAddress: activeSafe.address, safeTxHash }),
      activeSafe,
    })

    expect(result).toBe(safeTxHash)
  })

  it('throws a review mismatch when the txId belongs to another Safe than the active one', () => {
    const activeSafe = activeSafeOn('1')
    const otherSafeAddress = generateChecksummedAddress()
    const safeTxHash = generateSafeTxHash()

    const sign = () =>
      getReviewedSafeTxHash({
        txId: generateMultisigTxId(otherSafeAddress, safeTxHash),
        draft: undefined,
        reviewedTxDetails: generateMultisigTxDetails({ safeAddress: otherSafeAddress, safeTxHash }),
        activeSafe,
      })

    expect(sign).toThrow(
      new ReviewedTxMismatchError('This transaction belongs to a different Safe account than the active one.'),
    )
  })

  it('throws a review mismatch when the reviewed details show another safeTxHash than the txId', () => {
    const activeSafe = activeSafeOn('1')

    const sign = () =>
      getReviewedSafeTxHash({
        txId: generateMultisigTxId(activeSafe.address, generateSafeTxHash()),
        draft: undefined,
        reviewedTxDetails: generateMultisigTxDetails({
          safeAddress: activeSafe.address,
          safeTxHash: generateSafeTxHash(),
        }),
        activeSafe,
      })

    expect(sign).toThrow(new ReviewedTxMismatchError('The transaction on screen is not the one being signed.'))
  })

  it('throws a review mismatch when a bare safeTxHash was reviewed on another Safe than the active one', () => {
    const activeSafe = activeSafeOn('1')
    const safeTxHash = generateSafeTxHash()

    const sign = () =>
      getReviewedSafeTxHash({
        txId: safeTxHash,
        draft: undefined,
        reviewedTxDetails: generateMultisigTxDetails({ safeAddress: generateChecksummedAddress(), safeTxHash }),
        activeSafe,
      })

    expect(sign).toThrow(ReviewedTxMismatchError)
  })

  it('throws a review mismatch when no reviewed details are available', () => {
    const activeSafe = activeSafeOn('1')

    const sign = () =>
      getReviewedSafeTxHash({
        txId: generateMultisigTxId(activeSafe.address, generateSafeTxHash()),
        draft: undefined,
        reviewedTxDetails: undefined,
        activeSafe,
      })

    expect(sign).toThrow(ReviewedTxMismatchError)
  })

  it('throws without a review mismatch when the txId does not identify a Safe transaction', () => {
    const activeSafe = activeSafeOn('1')

    const sign = () =>
      getReviewedSafeTxHash({ txId: faker.string.uuid(), draft: undefined, reviewedTxDetails: undefined, activeSafe })

    expect(sign).toThrow('Cannot sign: the transaction ID does not identify a Safe transaction.')
  })

  it('returns the draft hash when the draft was composed for the active Safe', () => {
    const activeSafe = activeSafeOn('1')
    const draft = draftFor(activeSafe, generateSafeTxHash())

    const result = getReviewedSafeTxHash({
      txId: draft.safeTxHash,
      draft,
      reviewedTxDetails: draft.txDetails,
      activeSafe,
    })

    expect(result).toBe(draft.safeTxHash)
  })

  it('throws a review mismatch when the draft was composed on another chain than the active one', () => {
    const draft = draftFor(activeSafeOn('1'), generateSafeTxHash())
    const activeSafe = { address: draft.safeAddress as SafeInfo['address'], chainId: '137' }

    const sign = () =>
      getReviewedSafeTxHash({ txId: draft.safeTxHash, draft, reviewedTxDetails: draft.txDetails, activeSafe })

    expect(sign).toThrow(
      new ReviewedTxMismatchError('This transaction was created on a different network than the active one.'),
    )
  })

  it('throws a review mismatch when the draft was composed for another Safe than the active one', () => {
    const draft = draftFor(activeSafeOn('1'), generateSafeTxHash())
    const activeSafe = activeSafeOn('1')

    const sign = () =>
      getReviewedSafeTxHash({ txId: draft.safeTxHash, draft, reviewedTxDetails: draft.txDetails, activeSafe })

    expect(sign).toThrow(
      new ReviewedTxMismatchError('This transaction belongs to a different Safe account than the active one.'),
    )
  })
})
