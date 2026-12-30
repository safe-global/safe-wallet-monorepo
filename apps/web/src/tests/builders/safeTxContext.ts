import type { SafeTxContextParams } from '@safe-global/views/components/tx-flow/SafeTxContext'
import { Builder, type IBuilder } from '../Builder'

export const safeTxContextBuilder = (): IBuilder<SafeTxContextParams> =>
  Builder.new<SafeTxContextParams>().with({
    setSafeTx: vi.fn(),
    setSafeMessage: vi.fn(),
    setSafeMessageHash: vi.fn(),
    setSafeTxError: vi.fn(),
    setNonce: vi.fn(),
    setNonceNeeded: vi.fn(),
    setSafeTxGas: vi.fn(),
    setTxOrigin: vi.fn(),
    isReadOnly: false,
    setFeeGasToken: vi.fn(),
  })
