import { useState, type ReactNode } from 'react'
import { faker } from '@faker-js/faker'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import { EditModeProvider } from '@safe-global/views/features/spaces/components/Policies/SpendingLimitFlow/EditFlow/EditModeContext'
import { fakerChecksummedAddress, renderWithUserEvent, screen, within } from '@/tests/test-utils'
import {
  createAllowlistEntry,
  createDefaultAllowlistValues,
  type AllowlistToken,
  type RecipientAllowlistFormValues,
} from '../../types'
import type { HeldTokenAddresses } from '../../hooks/useHeldTokenAddresses'
import { tokenOptionsResult } from '@/hooks/useSpendingLimitTokenOptions.testData'
import type { SpendingLimitTokensResult } from '../../hooks/useSpendingLimitTokens'
import { spendingLimitTokensResult } from '../../hooks/useSpendingLimitTokens.testData'
import { UNLIMITED_CAPACITY, type AllowlistCapacity } from '../../utils/allowlistCapacity'
import RecipientAllowlistForm from '../RecipientAllowlistForm'

jest.mock('../TokenField', () => ({
  __esModule: true,
  default: ({
    token,
    excluded,
    disabled,
    onChange,
  }: {
    token?: AllowlistToken
    excluded: string[]
    disabled: boolean
    onChange: (token?: AllowlistToken) => void
  }) => (
    <div
      data-testid="token-field"
      data-token={token?.address ?? ''}
      data-excluded={excluded.join(',')}
      data-disabled={String(disabled)}
    >
      <button type="button" onClick={() => onChange({ address: fakerChecksummedAddress(), symbol: 'DAI' })}>
        pick token
      </button>
    </div>
  ),
}))
jest.mock('../RecipientsField', () => ({
  __esModule: true,
  default: ({ recipients, disabled }: { recipients: unknown[]; disabled: boolean }) => (
    <div data-testid="recipients-field" data-count={recipients.length} data-disabled={String(disabled)} />
  ),
}))

const ACCOUNT = { chainId: '1', address: fakerChecksummedAddress(), label: 'Treasury' }
const USDC: AllowlistToken = { address: fakerChecksummedAddress(), symbol: 'USDC' }
const ETH: AllowlistToken = { address: ZERO_ADDRESS, symbol: 'ETH' }

const heldTokens = (overrides: Partial<HeldTokenAddresses> = {}): HeldTokenAddresses => ({
  ...tokenOptionsResult([{ address: ZERO_ADDRESS, symbol: 'ETH', name: 'Ether', decimals: 18, group: 'held' }]),
  addresses: [ZERO_ADDRESS],
  ...overrides,
})

const Form = ({
  initialValues = createDefaultAllowlistValues(),
  showSections = true,
  hasAccount = true,
  held = heldTokens(),
  limits = spendingLimitTokensResult(),
  capacity = UNLIMITED_CAPACITY,
  children,
}: {
  initialValues?: RecipientAllowlistFormValues
  showSections?: boolean
  hasAccount?: boolean
  held?: HeldTokenAddresses
  limits?: SpendingLimitTokensResult
  capacity?: AllowlistCapacity
  children?: ReactNode
}) => {
  const [values, setValues] = useState(initialValues)
  return (
    <RecipientAllowlistForm
      values={values}
      onChange={setValues}
      heldTokens={held}
      spendingLimits={limits}
      account={hasAccount ? ACCOUNT : undefined}
      capacity={capacity}
      showSections={showSections}
    >
      {children}
    </RecipientAllowlistForm>
  )
}

const cards = () => screen.queryAllByTestId('allowlist-token-card')
const recipient = () => ({ address: fakerChecksummedAddress(), name: faker.person.firstName() })

describe('RecipientAllowlistForm', () => {
  it('should, when creating, show one empty card and no summary', () => {
    renderWithUserEvent(<Form />)

    expect(cards()).toHaveLength(1)
    expect(within(cards()[0]).getByTestId('token-field')).toHaveAttribute('data-token', '')
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('should, when a card has no token yet, disable its recipients field', () => {
    renderWithUserEvent(<Form />)

    expect(screen.getByTestId('recipients-field')).toHaveAttribute('data-disabled', 'true')
  })

  it('should, when a card has its token, enable its recipients field', () => {
    renderWithUserEvent(<Form initialValues={{ entries: [createAllowlistEntry(USDC)] }} />)

    expect(screen.getByTestId('recipients-field')).toHaveAttribute('data-disabled', 'false')
  })

  it('should, before a Safe is picked, disable the token field and Add token', () => {
    renderWithUserEvent(<Form hasAccount={false} />)

    expect(screen.getByTestId('token-field')).toHaveAttribute('data-disabled', 'true')
    expect(screen.getByRole('button', { name: 'Add token' })).toBeDisabled()
  })

  it('should, when Add token is clicked, add an empty card at the bottom', async () => {
    const { user } = renderWithUserEvent(<Form initialValues={{ entries: [createAllowlistEntry(USDC)] }} />)

    await user.click(screen.getByRole('button', { name: 'Add token' }))

    expect(cards()).toHaveLength(2)
    expect(within(cards()[1]).getByTestId('token-field')).toHaveAttribute('data-token', '')
  })

  it("should, when there are several cards, not offer a card the other cards' tokens", () => {
    renderWithUserEvent(
      <Form
        initialValues={{ entries: [createAllowlistEntry(USDC), createAllowlistEntry(ETH), createAllowlistEntry()] }}
      />,
    )

    expect(within(cards()[0]).getByTestId('token-field')).toHaveAttribute('data-excluded', ETH.address)
    expect(within(cards()[2]).getByTestId('token-field')).toHaveAttribute(
      'data-excluded',
      `${USDC.address},${ETH.address}`,
    )
  })

  it('should, when a token is picked in a card, keep it in that card only', async () => {
    const { user } = renderWithUserEvent(
      <Form initialValues={{ entries: [createAllowlistEntry(USDC), createAllowlistEntry()] }} />,
    )

    await user.click(within(cards()[1]).getByRole('button', { name: 'pick token' }))

    expect(within(cards()[0]).getByTestId('token-field')).toHaveAttribute('data-token', USDC.address)
    expect(within(cards()[1]).getByTestId('token-field')).not.toHaveAttribute('data-token', '')
  })

  it('should, when no more tokens fit, disable Add token and say so', () => {
    const card = createAllowlistEntry(USDC, [recipient()])

    renderWithUserEvent(
      <Form initialValues={{ entries: [card] }} capacity={{ canAddToken: false, fullEntryIds: [] }} />,
    )

    expect(screen.getByRole('button', { name: 'Add token' })).toBeDisabled()
    expect(screen.getByTestId('recipients-field')).toHaveAttribute('data-disabled', 'false')
    expect(screen.getByRole('status')).toHaveTextContent('No more tokens can be added.')
  })

  it('should, when one card takes no more recipients, disable the field of that card and say so in the card', () => {
    const full = createAllowlistEntry(ETH, [recipient()])
    const open = createAllowlistEntry(USDC, [recipient()])

    renderWithUserEvent(
      <Form initialValues={{ entries: [full, open] }} capacity={{ canAddToken: true, fullEntryIds: [full.id] }} />,
    )

    const [fullCard, openCard] = cards().map((card) => within(card))
    expect(fullCard.getByTestId('recipients-field')).toHaveAttribute('data-disabled', 'true')
    expect(fullCard.getByRole('status')).toHaveTextContent('No more recipients can be added.')
    expect(openCard.getByTestId('recipients-field')).toHaveAttribute('data-disabled', 'false')
    expect(openCard.queryByRole('status')).not.toBeInTheDocument()
  })

  it('should, when nothing more fits, say so once for tokens and recipients', () => {
    const card = createAllowlistEntry(ETH, [recipient()])

    renderWithUserEvent(
      <Form initialValues={{ entries: [card] }} capacity={{ canAddToken: false, fullEntryIds: [card.id] }} />,
    )

    expect(screen.getByRole('status')).toHaveTextContent('No more tokens or recipients can be added.')
  })

  it('should, when the allowlist is too large, show the reason instead of the warnings', () => {
    const card = createAllowlistEntry(ETH, [recipient()])
    const error = faker.lorem.sentence()

    renderWithUserEvent(
      <Form initialValues={{ entries: [card] }} capacity={{ error, canAddToken: false, fullEntryIds: [card.id] }} />,
    )

    expect(screen.getByRole('alert')).toHaveTextContent(error)
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('should, when there is a single card, offer no way to remove it', () => {
    renderWithUserEvent(<Form />)

    expect(screen.queryByRole('button', { name: 'Remove token' })).not.toBeInTheDocument()
  })

  it('should, when a card is removed, keep the other cards with their recipients', async () => {
    const kept = createAllowlistEntry(ETH, [recipient(), recipient()])
    const { user } = renderWithUserEvent(
      <Form initialValues={{ entries: [createAllowlistEntry(USDC, [recipient()]), kept] }} />,
    )

    await user.click(within(cards()[0]).getByRole('button', { name: 'Remove token' }))

    expect(cards()).toHaveLength(1)
    expect(within(cards()[0]).getByTestId('token-field')).toHaveAttribute('data-token', ETH.address)
    expect(within(cards()[0]).getByTestId('recipients-field')).toHaveAttribute('data-count', '2')
  })

  it.each<[string, (refetch: () => void) => { held?: HeldTokenAddresses; limits?: SpendingLimitTokensResult }, string]>(
    [
      ['tokens', (refetch) => ({ held: heldTokens({ isError: true, refetch }) }), 'Could not load the tokens'],
      [
        'popular tokens',
        (refetch) => ({ held: heldTokens({ isPopularError: true, refetchPopular: refetch }) }),
        "Couldn't load popular tokens",
      ],
      [
        'spending limits',
        (refetch) => ({ limits: spendingLimitTokensResult([], { isError: true, refetch }) }),
        'Could not load the spending limits',
      ],
    ],
  )('should, when the %s fail to load, say so once above the cards and offer a retry', async (_, failing, text) => {
    const refetch = jest.fn()
    const { user } = renderWithUserEvent(
      <Form initialValues={{ entries: [createAllowlistEntry(USDC), createAllowlistEntry()] }} {...failing(refetch)} />,
    )

    await user.click(screen.getByRole('button', { name: 'Retry' }))

    expect(screen.getAllByText(new RegExp(text))).toHaveLength(1)
    expect(refetch).toHaveBeenCalledTimes(1)
  })

  it('should, when editing, show the edit summary', () => {
    renderWithUserEvent(
      <EditModeProvider>
        <Form />
      </EditModeProvider>,
    )

    expect(screen.getByRole('status')).toHaveTextContent("You're editing the allowlist on Treasury.")
    expect(screen.getByRole('status')).toHaveTextContent(
      'Anything you deselect will be blocked once the change applies.',
    )
  })

  it('should, when the Safe cannot take an allowlist, hide the edit summary and the cards', () => {
    renderWithUserEvent(
      <EditModeProvider>
        <Form showSections={false} />
      </EditModeProvider>,
    )

    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    expect(cards()).toHaveLength(0)
    expect(screen.queryByRole('button', { name: 'Add token' })).not.toBeInTheDocument()
  })

  it('should, when given children, render them between the edit summary and the cards', () => {
    renderWithUserEvent(
      <EditModeProvider>
        <Form>
          <div data-testid="account-field" />
        </Form>
      </EditModeProvider>,
    )

    const summary = screen.getByRole('status')
    const field = screen.getByTestId('account-field')
    expect(summary.compareDocumentPosition(field) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(field.compareDocumentPosition(cards()[0]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })
})
