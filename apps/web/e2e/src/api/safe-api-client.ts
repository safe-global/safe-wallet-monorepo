/**
 * Safe Client Gateway API client for test setup and verification.
 *
 * Rule: Use API for precondition checks and data verification.
 * Reserve Playwright for what only a browser can test.
 */
import { cgwBaseUrl, CHAIN_IDS } from '../data/constants'
import type { SafeInfo, BalancesResponse } from '../types/safe.types'
import type { CollectiblePage } from '@safe-global/store/gateway/AUTO_GENERATED/collectibles'
import type { DelegatesGetDelegatesV3ApiResponse } from '@safe-global/store/gateway/AUTO_GENERATED/delegates'
import type { Message } from '@safe-global/store/gateway/AUTO_GENERATED/messages'
import type { Portfolio } from '@safe-global/store/gateway/AUTO_GENERATED/portfolios'
import type {
  CreationTransaction,
  QueuedItemPage,
  Transaction,
  TransactionDetails,
  TransactionItemPage,
} from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import { nonceOf, transactionsIn } from './transaction-items'

const REQUEST_TIMEOUT_MS = 10_000
const RETRY_DELAY_MS = 1_000

async function apiError(response: Response): Promise<Error> {
  const body = await response.text().catch(() => '')
  return new Error(`API ${response.status}: ${response.statusText} — ${response.url}${body ? `\n${body}` : ''}`)
}

export class SafeApiClient {
  private baseUrl: string
  private chainId: string

  constructor(chainId: string = CHAIN_IDS.sepolia, baseUrl: string = cgwBaseUrl()) {
    this.baseUrl = baseUrl
    this.chainId = chainId
  }

  /**
   * GET request with timeout and single retry on 5xx / network errors; returns the last response.
   * 4xx responses return at once (real failures, not transient).
   */
  private async request(path: string, retries = 1): Promise<Response> {
    const url = `${this.baseUrl}${path}`
    for (let attempt = 0; ; attempt++) {
      const isLastAttempt = attempt >= retries
      try {
        const response = await fetch(url, {
          headers: { 'Content-Type': 'application/json' },
          signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        })
        if (response.status < 500 || isLastAttempt) {
          return response
        }
      } catch (err) {
        if (isLastAttempt) {
          throw err
        }
      }
      await new Promise((r) => setTimeout(r, RETRY_DELAY_MS))
    }
  }

  private async get<T>(path: string, retries = 1): Promise<T> {
    const response = await this.request(path, retries)
    if (!response.ok) {
      throw await apiError(response)
    }
    return response.json() as Promise<T>
  }

  /** Get Safe info (owners, threshold, nonce, modules) */
  async getSafeInfo(safeAddress: string): Promise<SafeInfo> {
    return this.get<SafeInfo>(`/v1/chains/${this.chainId}/safes/${safeAddress}`)
  }

  /** Get the nonce of the next transaction of the Safe */
  async getNonce(safeAddress: string): Promise<number> {
    return (await this.getSafeInfo(safeAddress)).nonce
  }

  /** Get the addresses of the Safes that `owner` (an account or a Safe) owns */
  async getOwnedSafes(owner: string): Promise<string[]> {
    return (await this.get<{ safes: string[] }>(`/v1/chains/${this.chainId}/owners/${owner}/safes`)).safes
  }

  /** Get token balances for a Safe; `trusted` limits them to the tokens the Transaction Service trusts */
  async getBalances(
    safeAddress: string,
    currency = 'usd',
    { trusted }: { trusted?: boolean } = {},
  ): Promise<BalancesResponse> {
    const query = trusted === undefined ? '' : `?trusted=${trusted}`
    return this.get<BalancesResponse>(`/v1/chains/${this.chainId}/safes/${safeAddress}/balances/${currency}${query}`)
  }

  /** Get the portfolio (Zerion) of an address on this client's chain, as the wallet asks for its default token list */
  async getPortfolio(address: string, fiatCode = 'USD'): Promise<Portfolio> {
    const query = new URLSearchParams({ chainIds: this.chainId, fiatCode, trusted: 'true' })
    return this.get<Portfolio>(`/v1/portfolio/${address}?${query}`)
  }

  async getQueuedTransactions(safeAddress: string): Promise<QueuedItemPage> {
    return this.get(`/v1/chains/${this.chainId}/safes/${safeAddress}/transactions/queued`)
  }

  /** Get the queued transactions, without the labels and conflict headers of the queue page */
  async getQueued(safeAddress: string): Promise<Transaction[]> {
    return transactionsIn(await this.getQueuedTransactions(safeAddress))
  }

  /** Get the proposers (delegates) of a Safe from the Queue Service */
  async getDelegates(safeAddress: string): Promise<DelegatesGetDelegatesV3ApiResponse> {
    return this.get(`/v3/chains/${this.chainId}/delegates?safe=${safeAddress}`)
  }

  async getTransactionHistory(safeAddress: string): Promise<TransactionItemPage> {
    return this.get(`/v1/chains/${this.chainId}/safes/${safeAddress}/transactions/history`)
  }

  /** Get a transaction by its ID (`multisig_<safe>_<safeTxHash>`); null when CGW does not know it */
  async findTransaction(txId: string): Promise<TransactionDetails | null> {
    const response = await this.request(`/v1/chains/${this.chainId}/transactions/${txId}`)
    if (response.status === 404) {
      return null
    }
    if (!response.ok) {
      throw await apiError(response)
    }
    return response.json() as Promise<TransactionDetails>
  }

  /** Get the executed multisig transaction at `nonce`; null until the history lists it */
  async findExecutedTransaction(safeAddress: string, nonce: number): Promise<TransactionDetails | null> {
    const history = transactionsIn(await this.getTransactionHistory(safeAddress))
    const executed = history.find((transaction) => nonceOf(transaction) === nonce)
    return executed ? this.findTransaction(executed.id) : null
  }

  /** Get the hash of the chain transaction that executed the multisig transaction at `nonce` */
  async getExecutionTxHash(safeAddress: string, nonce: number): Promise<string> {
    const txHash = (await this.findExecutedTransaction(safeAddress, nonce))?.txHash
    if (!txHash) {
      throw new Error(`CGW has no execution hash for nonce ${nonce} of ${safeAddress}`)
    }
    return txHash
  }

  /** Get the hash of the chain transaction that deployed the Safe; null until CGW has indexed the creation */
  async findCreationTxHash(safeAddress: string): Promise<string | null> {
    const response = await this.request(`/v1/chains/${this.chainId}/safes/${safeAddress}/transactions/creation`)
    if (response.status === 404) {
      return null
    }
    if (!response.ok) {
      throw await apiError(response)
    }
    const creation = (await response.json()) as CreationTransaction
    return creation.transactionHash
  }

  /** Get an off-chain message by its Safe message hash */
  async getMessage(messageHash: string): Promise<Message> {
    return this.get<Message>(`/v1/chains/${this.chainId}/messages/${messageHash}`)
  }

  /** Get collectibles (NFTs) */
  async getCollectibles(safeAddress: string): Promise<CollectiblePage> {
    return this.get(`/v2/chains/${this.chainId}/safes/${safeAddress}/collectibles`)
  }

  /** Get supported chains */
  async getChains(): Promise<unknown> {
    return this.get('/v1/chains')
  }
}
