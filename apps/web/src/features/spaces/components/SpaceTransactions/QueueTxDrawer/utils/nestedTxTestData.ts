import { faker } from '@faker-js/faker'
import { ZeroAddress } from 'ethers'
import { Safe__factory } from '@safe-global/utils/types/contracts'
import { transactionDataBuilder, transactionDetailsBuilder } from '@/tests/builders/transactionDetails'
import { fakerChecksummedAddress } from '@/tests/test-utils'
import { customTxInfo } from './test-helpers'

const safeInterface = Safe__factory.createInterface()

export const approveHashHexData = (): string =>
  safeInterface.encodeFunctionData('approveHash', [faker.string.hexadecimal({ length: 64 })])

export const execTransactionHexData = (): string =>
  safeInterface.encodeFunctionData('execTransaction', [
    fakerChecksummedAddress(),
    0,
    '0x',
    0,
    0,
    0,
    0,
    ZeroAddress,
    ZeroAddress,
    '0x',
  ])

export const approveHashTxInfo = () => customTxInfo({ methodName: 'approveHash', dataSize: '36' })

export const execTransactionTxInfo = () => customTxInfo({ methodName: 'execTransaction' })

export const detailsWithHexData = (hexData: string, txId?: string) =>
  transactionDetailsBuilder()
    .with({ ...(txId && { txId }), txData: transactionDataBuilder().with({ hexData }).build() })
    .build()
