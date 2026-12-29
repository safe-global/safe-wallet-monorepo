import { http, HttpResponse } from 'msw'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import { checksumAddress } from '@safe-global/utils/utils/addresses'
import { fakerChecksummedAddress, renderWithUserEvent, screen, waitFor, within } from '@/tests/test-utils'
import { server } from '@/tests/server'
import { GATEWAY_URL } from '@/config/gateway'
import { erc20TokenMetadataBuilder, erc721TokenMetadataBuilder } from '@/tests/builders/tokens'
import {
  NOT_ERC20_TOKEN_TEXT,
  RETRY_LABEL,
  TOKEN_ALREADY_ADDED_TEXT,
  TOKENS_SEARCH_PLACEHOLDER,
  UNKNOWN_TOKEN_DETAIL,
} from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'
import { shortenAddress } from '@safe-global/utils/utils/formatters'
import {
  NO_TOKENS_FOUND_TEXT,
  TOKEN_LOOKUP_ERROR_TEXT,
  UNTRUSTED_TOKEN_WARNING,
} from '@safe-global/views/features/spaces/components/Policies/SpendingLimitFlow/TokenSelector/constants'
import { tokenOptionBuilder } from '@/utils/tokenOptions.testData'
import { tokenOptionsResult } from '@/hooks/useSpendingLimitTokenOptions.testData'
import type { TokenOption } from '@/utils/tokenOptions'
import type { HeldTokenAddresses } from '../../hooks/useHeldTokenAddresses'
import type { SpendingLimitTokensResult } from '../../hooks/useSpendingLimitTokens'
import { spendingLimitTokensResult } from '../../hooks/useSpendingLimitTokens.testData'
import type { AllowlistToken } from '../../types'
import TokenField from '../TokenField'

const TOKEN_URL = `${GATEWAY_URL}/v1/chains/:chainId/tokens/:address`

const ETH = tokenOptionBuilder().with({ address: ZERO_ADDRESS, symbol: 'ETH', name: 'Ether', group: 'held' }).build()
const USDC = tokenOptionBuilder().with({ symbol: 'USDC', name: 'USD Coin', group: 'held' }).build()
const DAI = tokenOptionBuilder().with({ symbol: 'DAI', name: 'Dai Stablecoin', group: 'popular' }).build()

const asToken = ({ address, symbol, logoUri }: TokenOption): AllowlistToken => ({ address, symbol, logoUri })

const held = (overrides: Partial<HeldTokenAddresses> = {}): HeldTokenAddresses => ({
  ...tokenOptionsResult([ETH, USDC, DAI]),
  addresses: [ETH.address, USDC.address],
  ...overrides,
})

const spendingLimitsOn = (tokens: TokenOption[]): SpendingLimitTokensResult =>
  spendingLimitTokensResult(
    tokens.map(({ address, symbol, decimals }) => ({ address, symbol, decimals, logoUri: null })),
  )

const renderField = ({
  token,
  heldTokens = held(),
  spendingLimits = spendingLimitsOn([]),
  excluded = [],
  disabled = false,
}: {
  token?: AllowlistToken
  heldTokens?: HeldTokenAddresses
  spendingLimits?: SpendingLimitTokensResult
  excluded?: string[]
  disabled?: boolean
} = {}) => {
  const onChange = jest.fn()
  const rendered = renderWithUserEvent(
    <TokenField
      token={token}
      onChange={onChange}
      heldTokens={heldTokens}
      spendingLimits={spendingLimits}
      excluded={excluded}
      disabled={disabled}
    />,
  )
  return { ...rendered, onChange }
}

const search = () => screen.getByRole('combobox', { name: TOKENS_SEARCH_PLACEHOLDER })
const optionTexts = () => screen.getAllByRole('option').map((option) => option.textContent)

describe('TokenField', () => {
  it("should, when the search field is focused, list the Safe's tokens and the popular ones, without checkboxes", async () => {
    const { user } = renderField()

    await user.click(search())

    expect(optionTexts()).toEqual([
      'ETH·Ether',
      expect.stringMatching(/^USDC·USD Coin/),
      expect.stringMatching(/^DAI·Dai Stablecoin/),
    ])
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument()
  })

  it('should show an ERC-20 option by its symbol and name, with its contract address on the second line', async () => {
    const { user } = renderField()

    await user.click(search())

    const option = screen.getByRole('option', { name: /USDC/ })
    expect(option).toHaveTextContent(`USDC·USD Coin${checksumAddress(USDC.address)}`)
  })

  it('should show the native token by its symbol and name, without an address', async () => {
    const { user } = renderField()

    await user.click(search())

    expect(screen.getByRole('option', { name: /ETH/ })).toHaveTextContent(/^ETH·Ether$/)
  })

  it("should, when a token's name repeats its symbol, show the symbol once", async () => {
    const EURC = tokenOptionBuilder().with({ symbol: 'EURC', name: 'EURC', group: 'held' }).build()
    const { user } = renderField({ heldTokens: held({ options: [EURC], addresses: [EURC.address] }) })

    await user.click(search())

    expect(screen.getByRole('option', { name: /EURC/ })).toHaveTextContent(
      new RegExp(`^EURC${checksumAddress(EURC.address)}`),
    )
  })

  it('should, when a token has a name but no symbol, show the name as its label without a dot', async () => {
    const unnamed = tokenOptionBuilder().with({ symbol: '', name: 'Treasury Share', group: 'held' }).build()
    const { user } = renderField({ heldTokens: held({ options: [unnamed], addresses: [unnamed.address] }) })

    await user.click(search())

    expect(screen.getByRole('option', { name: /Treasury Share/ })).toHaveTextContent(
      new RegExp(`^Treasury Share${checksumAddress(unnamed.address)}`),
    )
  })

  it('should, when the pasted address is an untrusted ERC-20, show the warning in place of its address', async () => {
    const pasted = fakerChecksummedAddress()
    const token = erc20TokenMetadataBuilder().with({ address: pasted, symbol: 'FAKE', trusted: false }).build()
    server.use(http.get(TOKEN_URL, () => HttpResponse.json(token)))
    const { user } = renderField()

    await user.click(search())
    await user.paste(pasted)

    const option = await screen.findByRole('option', { name: /FAKE/ })
    expect(option).toHaveTextContent(UNTRUSTED_TOKEN_WARNING)
    expect(within(option).queryByText(pasted)).not.toBeInTheDocument()
  })

  it('should, when the Safe has a spending limit, list its token first under its own header with a mark', async () => {
    const { user } = renderField({ spendingLimits: spendingLimitsOn([DAI]) })

    await user.click(search())

    const [spendingLimitGroup, otherGroup] = within(screen.getByRole('listbox')).getAllByRole('group')
    expect(spendingLimitGroup).toHaveTextContent('In spending limits')
    expect(
      within(spendingLimitGroup)
        .getAllByRole('option')
        .map((option) => option.textContent),
    ).toEqual([expect.stringMatching(/^DAI·Dai Stablecoin/)])
    expect(within(spendingLimitGroup).getByTestId('spending-limit-token-mark')).toBeInTheDocument()
    expect(otherGroup).toHaveTextContent('Other tokens')
    expect(within(otherGroup).queryByTestId('spending-limit-token-mark')).not.toBeInTheDocument()
  })

  it('should, when the Safe has a spending limit, not pick its token by itself', () => {
    const { onChange } = renderField({ spendingLimits: spendingLimitsOn([DAI]) })

    expect(onChange).not.toHaveBeenCalled()
    expect(screen.queryByRole('button', { name: 'Allow DAI' })).not.toBeInTheDocument()
  })

  it('should, when the token of a spending limit is picked, mark its chip', () => {
    renderField({ token: asToken(DAI), spendingLimits: spendingLimitsOn([DAI]) })

    expect(
      within(screen.getByRole('button', { name: /^Allow DAI/ })).getByTestId('spending-limit-token-mark'),
    ).toBeInTheDocument()
  })

  it('should, when the mark on a chip is clicked, keep the token', async () => {
    const { user, onChange } = renderField({ token: asToken(DAI), spendingLimits: spendingLimitsOn([DAI]) })

    await user.click(screen.getByTestId('spending-limit-token-mark'))

    expect(onChange).not.toHaveBeenCalled()
  })

  it('should, when a token is picked from the list, pick it with its symbol and logo', async () => {
    const { user, onChange } = renderField()

    await user.click(search())
    await user.click(screen.getByRole('option', { name: /DAI/ }))

    expect(onChange).toHaveBeenCalledWith(asToken(DAI))
  })

  it('should, when a token is picked, show it as a chip instead of the search field', () => {
    renderField({ token: asToken(USDC) })

    expect(screen.getByRole('button', { name: 'Allow USDC' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.queryByRole('combobox', { name: TOKENS_SEARCH_PLACEHOLDER })).not.toBeInTheDocument()
  })

  it('should, when the token chip is clicked, take the token out', async () => {
    const { user, onChange } = renderField({ token: asToken(USDC) })

    await user.click(screen.getByRole('button', { name: 'Allow USDC' }))

    expect(onChange).toHaveBeenCalledWith(undefined)
  })

  it('should, when another card has a token, not offer it again', async () => {
    const { user } = renderField({ excluded: [USDC.address.toLowerCase()] })

    await user.click(search())

    expect(optionTexts()).toEqual(['ETH·Ether', expect.stringMatching(/^DAI·Dai Stablecoin/)])
  })

  it('should, when the address of a token in another card is pasted, say it is already in the allowlist', async () => {
    const { user } = renderField({ excluded: [USDC.address] })

    await user.click(search())
    await user.paste(USDC.address.toLowerCase())

    expect(screen.getByText(TOKEN_ALREADY_ADDED_TEXT)).toBeInTheDocument()
    expect(screen.queryByRole('option')).not.toBeInTheDocument()
  })

  it('should, when a picked token is in no list, show it by its stored symbol', () => {
    const live: AllowlistToken = { address: fakerChecksummedAddress(), symbol: 'SAFE' }
    renderField({ token: live })

    expect(screen.getByRole('button', { name: 'Allow SAFE' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('should, when the address of an unlisted ERC-20 is pasted, offer it and pick it with its symbol', async () => {
    const pasted = fakerChecksummedAddress()
    const token = erc20TokenMetadataBuilder().with({ address: pasted, symbol: 'SAFE', trusted: true }).build()
    server.use(http.get(TOKEN_URL, () => HttpResponse.json(token)))
    const { user, onChange } = renderField()

    await user.click(search())
    await user.paste(pasted)
    await user.click(await screen.findByRole('option', { name: /SAFE/ }))

    expect(onChange).toHaveBeenCalledWith({ address: pasted, symbol: 'SAFE', logoUri: token.logoUri || undefined })
  })

  it('should, when the pasted address is no known token, offer it as an unknown token and pick it by its address', async () => {
    const pasted = fakerChecksummedAddress()
    server.use(http.get(TOKEN_URL, () => new HttpResponse(null, { status: 404 })))
    const { user, onChange } = renderField()

    await user.click(search())
    await user.paste(pasted)
    const option = await screen.findByRole('option', { name: new RegExp(UNKNOWN_TOKEN_DETAIL) })
    expect(option).toHaveTextContent(`${shortenAddress(pasted)}${UNKNOWN_TOKEN_DETAIL}`)

    await user.click(option)

    expect(onChange).toHaveBeenCalledWith({ address: pasted, symbol: shortenAddress(pasted), logoUri: undefined })
  })

  it('should, when the lookup of a pasted address fails, say so and look it up again on retry', async () => {
    let lookups = 0
    server.use(
      http.get(TOKEN_URL, () => {
        lookups += 1
        return new HttpResponse(null, { status: 500 })
      }),
    )
    const { user } = renderField()

    await user.click(search())
    await user.paste(fakerChecksummedAddress())
    expect(await screen.findByRole('alert')).toHaveTextContent(TOKEN_LOOKUP_ERROR_TEXT)

    await user.click(screen.getByRole('button', { name: RETRY_LABEL }))

    await waitFor(() => expect(lookups).toBe(2))
  })

  it('should, when the pasted address is an NFT, say only ERC-20 tokens can be added', async () => {
    const pasted = fakerChecksummedAddress()
    const nft = erc721TokenMetadataBuilder().with({ address: pasted }).build()
    server.use(http.get(TOKEN_URL, () => HttpResponse.json(nft)))
    const { user } = renderField()

    await user.click(search())
    await user.paste(pasted)

    expect(await screen.findByText(NOT_ERC20_TOKEN_TEXT)).toBeInTheDocument()
    expect(screen.queryByRole('option')).not.toBeInTheDocument()
  })

  it('should, when disabled, disable the search field', () => {
    renderField({ heldTokens: held({ options: [], addresses: [] }), disabled: true })

    expect(search()).toBeDisabled()
  })

  it('should, when there is no token to list, say no token was found', async () => {
    const { user } = renderField({ heldTokens: held({ options: [], addresses: [] }) })

    await user.click(search())

    expect(screen.getByText(NO_TOKENS_FOUND_TEXT)).toBeInTheDocument()
  })

  it('should, while the popular tokens load, show skeleton rows in the list', async () => {
    const { user } = renderField({ heldTokens: held({ isPopularLoading: true }) })

    await user.click(search())

    expect(screen.getByTestId('search-picker-loading')).toBeInTheDocument()
  })

  it('should, while the tokens load, show skeleton rows in the list', async () => {
    const { user } = renderField({ heldTokens: held({ options: [], addresses: [], isLoading: true }) })

    await user.click(search())

    expect(screen.getByTestId('search-picker-loading')).toBeInTheDocument()
  })
})
