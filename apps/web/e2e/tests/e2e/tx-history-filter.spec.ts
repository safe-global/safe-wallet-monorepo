import { parseUnits } from 'ethers'
import { test, expect } from '../../src/fixtures/journey.fixture'
import { TxHistoryPage } from '../../src/pages/tx-history.page'
import { seedExecutedTokenTransfer, seedExecutedTransfer, seedSafe } from '../../src/seed/safe'
import { SEPOLIA_USDC, seedTokenBalance } from '../../src/seed/tokens'

test.describe('Filter the transaction history', { tag: '@e2e' }, () => {
  test('should list only the executed transfer when an owner filters the history by outgoing transactions', async ({
    safePage,
    journey,
  }) => {
    // seedSafe funds the Safe with 1 ETH, its incoming transfer
    const safe = await seedSafe(journey, { owners: ['alice'], threshold: 1 })
    await seedExecutedTransfer(safe, { recipient: journey.newAddress(), amount: '0.001' })

    const history = new TxHistoryPage(safePage)
    await history.goto(safe.prefixedAddress)
    await expect(history.transactionsLabelled('Sent')).toHaveCount(1)
    await expect(history.transactionsLabelled('Received')).toHaveCount(1)

    // Incoming is the form's default type, so Outgoing proves that the choice reaches the request
    await history.filterByType('Outgoing')

    await expect(safePage).toHaveURL(/type=Outgoing/)
    await expect(history.transactions).toHaveCount(1)
    await expect(history.transactionsLabelled('Sent')).toHaveCount(1)
  })

  test('should list a token payment when an owner filters outgoing transactions by who was paid', async ({
    safePage,
    journey,
  }) => {
    const { address: usdc, decimals, symbol } = SEPOLIA_USDC
    const safe = await seedSafe(journey, { owners: ['alice'], threshold: 1 })
    const recipient = journey.newAddress()
    await seedTokenBalance(safe, { token: SEPOLIA_USDC, amount: parseUnits('10', decimals) })
    await seedExecutedTokenTransfer(safe, { token: usdc, recipient, amount: parseUnits('1.5', decimals) })

    const history = new TxHistoryPage(safePage)
    await history.goto(safe.prefixedAddress)
    await history.filterOutgoingByRecipient(recipient, 'Who was paid')

    await expect(safePage).toHaveURL(/transfers=true/)
    await expect(history.transactions).toHaveCount(1)
    await expect(history.transactionsLabelled('Sent')).toContainText(symbol)
  })
})
