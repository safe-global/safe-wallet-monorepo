import { type Page, type Locator } from '@playwright/test'
import { short } from '../../environment/scenarios/chain.mjs'

const EXECUTED_STATUS = /Transaction was (processed|successful)/

export class TxReviewPage {
  /** "I understand the risks": Safe Shield asks for it on a critical finding, e.g. a Safe not in the user's accounts */
  readonly riskConfirmation: Locator
  readonly continueButton: Locator
  /** Shown to an owner of a parent Safe, which can sign for the child Safe */
  readonly signerSelect: Locator
  readonly signButton: Locator
  /** A proposer who is not a signer gets this button in place of the sign step */
  readonly proposeButton: Locator
  /** The old execution method selector, still used by bulk execution */
  readonly connectedWalletMethod: Locator
  /** The fee card of the execute step and its "Pay fees from" dropdown */
  readonly feePayerCard: Locator
  readonly feePayerSelector: Locator
  readonly signerWalletOption: Locator
  readonly sponsoredOption: Locator
  readonly safeAccountOption: Locator
  /** The payer that the fee card shows without a choice, e.g. "Safe account" once the signed payload carries the fees */
  readonly lockedFeePayer: Locator
  /** The token the fees are paid in: a menu while the Safe account pays and holds more than one gas token */
  readonly feesTokenSelector: Locator
  readonly gasFeeRow: Locator
  /** Opens the gas settings in the fee card: editable while the connected wallet pays, read-only otherwise */
  readonly gasSettingsToggle: Locator
  readonly maxPriorityFeeInput: Locator
  readonly maxFeeInput: Locator
  readonly saveGasSettingsButton: Locator
  /** "<n> sponsored transactions left today" in the fee card */
  readonly remainingRelays: Locator
  /** The sponsored transactions left: the free daily ones, or the ones left this month on a Workspace plan */
  readonly sponsoredTxsCounter: Locator
  /** Shown in the fee card of the review in place of the counter while a trial withholds the plan's sponsored transactions */
  readonly trialSponsoringNotice: Locator
  readonly executeButton: Locator
  /** The spending-limit review has no signing step, only this button */
  readonly spendingLimitExecuteButton: Locator
  /** The alerts of the review: a failed check before the execution, or a submit that failed */
  readonly errors: Locator
  /** The success screen's status: "processed" once mined, "successful" once indexed */
  readonly status: Locator
  readonly submitActions: Locator
  /** The last signer of an m/n Safe gets Execute by default, and Sign in the submit actions */
  readonly signChoice: Locator
  /** Shown when the last signer of an m/n Safe signs instead of executing */
  readonly lastSignatureNotice: Locator
  readonly addToBatchChoice: Locator
  readonly addToBatchButton: Locator
  /** Submits a bulk execution, which has no sign step */
  readonly submitButton: Locator
  readonly closeButton: Locator
  /** Closes the success screen of an executed transaction */
  readonly finishButton: Locator
  readonly discardButton: Locator
  readonly signMessageButton: Locator
  /** Shown once a message has all its signatures; it hands the signature to the app that asked for it */
  readonly signedMessageContinueButton: Locator
  /** The Ledger dialog, open while the device reviews a transaction */
  readonly hashComparisonDialog: Locator
  /** The rows of a batch review, one per batched transaction, in batch order */
  readonly batchedTransactions: Locator
  /** The accordion that shows the transaction's method, e.g. `multiSend` */
  readonly transactionDetails: Locator
  /** In the toast after a proposal, which hides itself after 5 s */
  readonly viewTransactionLink: Locator

  constructor(private readonly page: Page) {
    this.riskConfirmation = page.getByTestId('risk-confirmation-checkbox')
    this.continueButton = page.getByTestId('continue-sign-btn')
    this.signerSelect = page.getByRole('combobox', { name: 'Signer account' })
    this.signButton = page.getByTestId('combo-submit-sign')
    this.proposeButton = page.getByRole('button', { name: 'Propose transaction' })
    this.connectedWalletMethod = page.getByTestId('connected-wallet-execution-method')
    this.feePayerCard = page.getByTestId('gas-payer-selector')
    this.feePayerSelector = page.getByTestId('fee-payer-selector')
    this.signerWalletOption = page.getByTestId('fee-payer-signer')
    this.sponsoredOption = page.getByTestId('fee-payer-sponsored')
    this.safeAccountOption = page.getByTestId('fee-payer-safe')
    this.lockedFeePayer = page.getByTestId('fee-payer-locked')
    this.feesTokenSelector = page.getByTestId('gas-token-selector')
    this.gasFeeRow = page.getByTestId('gas-fee-row')
    this.gasSettingsToggle = page.getByTestId('gas-fee-details-toggle')
    this.maxPriorityFeeInput = page.getByTestId('gas-param-maxPriorityFeePerGas')
    this.maxFeeInput = page.getByTestId('gas-param-maxFeePerGas')
    this.saveGasSettingsButton = page.getByTestId('gas-params-save')
    this.remainingRelays = page.getByText(/sponsored transactions? left today/)
    this.sponsoredTxsCounter = page.getByTestId('sponsored-txs-counter').or(page.getByTestId('sponsored-quota'))
    this.trialSponsoringNotice = page.getByTestId('trial-sponsoring-notice')
    this.executeButton = page.getByTestId('combo-submit-execute')
    this.spendingLimitExecuteButton = page.getByRole('button', { name: 'Execute', exact: true })
    this.errors = page.getByTestId('error-message')
    this.status = page.getByTestId('transaction-status')
    this.submitActions = page.getByTestId('combo-submit-dropdown')
    this.signChoice = page.getByRole('menuitem', { name: 'Sign', exact: true })
    this.lastSignatureNotice = page.getByText("You're providing the last signature")
    this.addToBatchChoice = page.getByRole('menuitem', { name: 'Add to batch' })
    this.addToBatchButton = page.getByTestId('combo-submit-batching')
    this.submitButton = page.getByRole('button', { name: 'Submit', exact: true })
    this.closeButton = page.getByRole('dialog').getByRole('button', { name: 'close' })
    this.finishButton = page.getByTestId('finish-transaction-btn')
    this.discardButton = page.getByRole('alertdialog').getByRole('button', { name: 'Discard' })
    this.signMessageButton = page.getByRole('button', { name: 'Sign', exact: true })
    this.signedMessageContinueButton = page.getByRole('button', { name: 'Continue', exact: true })
    this.hashComparisonDialog = page.getByRole('dialog', { name: 'Compare transaction hash' })
    this.batchedTransactions = page.getByRole('listitem').getByTestId('action-item')
    this.transactionDetails = page.getByRole('button', { name: /^Transaction details/ })
    this.viewTransactionLink = page
      .getByRole('alert')
      .filter({ hasText: 'Successfully added to queue' })
      .getByRole('link', { name: 'View transaction' })
  }

  /** The decoded call at `position` (from 1) in the "All actions" list of a multiSend review */
  multiSendAction(position: number): Locator {
    return this.page.getByRole('button', { name: new RegExp(`^${position} `) })
  }

  /** Continue from the review and sign with the connected wallet */
  async sign(): Promise<void> {
    await this.continueButton.click()
    await this.signButton.click()
  }

  /** Pick the token that the Safe pays the fees in, by its symbol, in the fee card of the review */
  async payFeesIn(symbol: string): Promise<void> {
    await this.feesTokenSelector.click()
    await this.page.getByRole('menuitem', { name: new RegExp(`^${symbol}\\b`) }).click()
  }

  /** Pick the Safe account as the payer of the fees in the fee card of the review */
  async payFeesFromSafe(): Promise<void> {
    await this.feePayerSelector.click()
    await this.safeAccountOption.click()
  }

  /** Wait until the signer select shows `name`, else `address`; it fills in once CGW returns the wallet's Safes */
  async waitForSigner(address: string, name?: string): Promise<void> {
    await this.signerSelect.filter({ hasText: name ?? short(address) }).waitFor()
  }

  /** The option for `address` in the open signer select, with an "Already signed" pill when it has signed */
  signerOption(address: string): Locator {
    return this.page.getByRole('option', { name: short(address) })
  }

  /** Pick `address` in the signer select */
  async chooseSigner(address: string): Promise<void> {
    await this.signerSelect.click()
    await this.signerOption(address).click()
  }

  /** Continue from the review and propose the transaction as a proposer, without a signature */
  async propose(): Promise<void> {
    await this.continueButton.click()
    await this.proposeButton.click()
  }

  /** Sign as the only signer that the threshold needs, execute with the connected wallet and wait until it is mined */
  async signAndExecute(): Promise<void> {
    await this.sign()
    await this.execute()
    await this.waitForExecution()
  }

  /** `signAndExecute` where a sponsor is sure to be on offer, such as a Safe in a Business Workspace */
  async signAndExecuteDecliningSponsor(): Promise<void> {
    await this.sign()
    await this.executeDecliningSponsor()
    await this.waitForExecution()
  }

  /** Execute a fully signed transaction with the relay, which pays the gas (the Pro plan or the chain's free transactions) */
  async executeWithRelay(): Promise<void> {
    await this.feePayerSelector.click()
    await this.sponsoredOption.click()
    await this.executeButton.click()
  }

  /** Execute a fully signed transaction with the connected wallet: picked when a sponsor is on offer, the only payer otherwise */
  async execute(): Promise<void> {
    await this.feePayerCard.waitFor()
    if (await this.feePayerSelector.isVisible()) {
      await this.feePayerSelector.click()
      await this.signerWalletOption.click()
    }
    await this.executeButton.click()
  }

  /**
   * Execute with the connected wallet where a sponsor is sure to be on offer. The offer arrives after the fee card
   * and makes itself the payer, so this waits for its selector; `execute` reads the card once and can miss it.
   */
  async executeDecliningSponsor(): Promise<void> {
    await this.payFeesFromSignerWallet()
    await this.executeButton.click()
  }

  /** Pick the connected wallet as the payer of the gas in the fee card of the execute step */
  async payFeesFromSignerWallet(): Promise<void> {
    await this.feePayerSelector.click()
    await this.signerWalletOption.click()
  }

  /**
   * Set the max priority fee and the max fee per gas of the execution, in Gwei, in the gas settings of the fee card.
   * The settings open with the estimate they have at that moment, so this waits until the wallet's fee is estimated:
   * the row is editable (the wallet pays) and shows an amount, which needs the gas limit.
   */
  async setGasFees({ maxPriorityFee, maxFee }: { maxPriorityFee: string; maxFee: string }): Promise<void> {
    await this.gasFeeRow.filter({ has: this.page.getByTestId('gas-fee-edit-button'), hasText: /\d/ }).waitFor()
    await this.gasSettingsToggle.click()
    await this.maxPriorityFeeInput.fill(maxPriorityFee)
    await this.maxFeeInput.fill(maxFee)
    await this.saveGasSettingsButton.click()
  }

  /** Continue from the review and add the transaction to the batch instead of signing it */
  async addToBatch(): Promise<void> {
    await this.continueButton.click()
    await this.submitActions.click()
    await this.addToBatchChoice.click()
    await this.addToBatchButton.click()
  }

  /** Execute the reviewed bulk with the connected wallet, not the relay */
  async executeBulk(): Promise<void> {
    await this.connectedWalletMethod.click()
    await this.submitButton.click()
  }

  /** Continue from the review and execute a fully signed transaction with the connected wallet */
  async continueAndExecute(): Promise<void> {
    await this.continueButton.click()
    await this.execute()
  }

  /** Continue from the review and execute with the connected wallet where a sponsor is sure to be on offer */
  async continueAndExecuteDecliningSponsor(): Promise<void> {
    await this.continueButton.click()
    await this.executeDecliningSponsor()
  }

  /** Continue from the review and execute with the relay, which pays the gas */
  async continueAndExecuteWithRelay(): Promise<void> {
    await this.continueButton.click()
    await this.executeWithRelay()
  }

  /** Continue from the review and pick Sign over Execute, as the last signer of an m/n Safe */
  async continueAndChooseSign(): Promise<void> {
    await this.continueButton.click()
    await this.submitActions.click()
    await this.signChoice.click()
  }

  /** Close the flow and confirm "Discard this transaction?"; an app that asked for it gets a rejection */
  async discard(): Promise<void> {
    await this.closeButton.click()
    await this.discardButton.click()
  }

  /** Sign a message of a 1/n Safe, then hand the signature to the app that asked for it */
  async signMessage(): Promise<void> {
    await this.signMessageButton.click()
    await this.signedMessageContinueButton.click()
  }

  /** Wait until the success screen reports the transaction as mined; the indexer may still be behind */
  async waitForExecution(): Promise<void> {
    await this.status.filter({ hasText: EXECUTED_STATUS }).waitFor()
  }

  /** Wait until the success screen reports the transaction as indexed; the app has then reloaded the Safe nonce */
  async waitForIndexing(): Promise<void> {
    await this.status.filter({ hasText: 'Transaction was successful' }).waitFor()
  }

  /** Wait until a flow that closes itself after a submit is gone; the chain can mine the transaction before that */
  async waitForFlowToClose(): Promise<void> {
    await this.closeButton.waitFor({ state: 'hidden' })
  }

  /** Tick the risk confirmation, which a Safe that is not in the user's accounts needs before it can continue */
  async confirmRisk(): Promise<void> {
    await this.riskConfirmation.click()
  }
}
