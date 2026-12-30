import type { Mock } from 'vitest'
import userEvent from '@testing-library/user-event'
import { faker } from '@faker-js/faker'
import { render, screen, fakerChecksummedAddress, fakerLookalikeAddress } from '@/tests/test-utils'
import { chainBuilder } from '@/tests/builders/chains'
import { getBlockExplorerLink } from '@safe-global/utils/utils/chains'
import { getCommonAffixLengths } from '@safe-global/utils/utils/addressSimilarity'
import { SimilarAddressTooltip } from '@/components/common/SimilarAddressNotice/SimilarAddressTooltip'

vi.mock('@/hooks/useChains')
const mockUseCurrentChain = (await import('@/hooks/useChains')).useCurrentChain as Mock
const mockUseChain = (await import('@/hooks/useChains')).useChain as Mock

describe('SimilarAddressTooltip', () => {
  const name = faker.company.name()
  const savedAddress = fakerChecksummedAddress()
  const enteredAddress = fakerLookalikeAddress(savedAddress)
  const chain = chainBuilder().build()

  beforeEach(() => {
    vi.clearAllMocks()
    mockUseCurrentChain.mockReturnValue(chain)
  })

  const hoverName = async (chainId?: string) => {
    render(
      <SimilarAddressTooltip
        name={name}
        savedAddress={savedAddress}
        enteredAddress={enteredAddress}
        chainId={chainId}
      />,
    )
    await userEvent.hover(screen.getByText(name))
    return screen.findByText('Address entered:')
  }

  it('shows the entered and the saved address on hover', async () => {
    const tooltip = (await hoverName()).closest('[data-slot="popover-content"]') as HTMLElement

    expect(screen.getByText(`Saved address (${name}):`)).toBeInTheDocument()
    expect(tooltip).toHaveTextContent(enteredAddress)
    expect(tooltip).toHaveTextContent(savedAddress)
  })

  it('bolds the ends the two addresses share', async () => {
    const tooltip = (await hoverName()).closest('[data-slot="popover-content"]') as HTMLElement
    const { prefixLen, suffixLen } = getCommonAffixLengths(enteredAddress, savedAddress)

    expect(Array.from(tooltip.querySelectorAll('b')).map((b) => b.textContent)).toEqual([
      enteredAddress.slice(2, 2 + prefixLen),
      enteredAddress.slice(-suffixLen),
      savedAddress.slice(2, 2 + prefixLen),
      savedAddress.slice(-suffixLen),
    ])
  })

  it('links both addresses to the block explorer of the current chain', async () => {
    await hoverName()

    const hrefs = screen.getAllByRole('link').map((link) => link.getAttribute('href'))
    expect(hrefs).toEqual([
      getBlockExplorerLink(chain, enteredAddress)?.href,
      getBlockExplorerLink(chain, savedAddress)?.href,
    ])
  })

  it('links to the block explorer of the given chain', async () => {
    const otherChain = chainBuilder().build()
    mockUseChain.mockReturnValue(otherChain)

    await hoverName(otherChain.chainId)

    expect(mockUseChain).toHaveBeenCalledWith(otherChain.chainId)
    const hrefs = screen.getAllByRole('link').map((link) => link.getAttribute('href'))
    expect(hrefs).toEqual([
      getBlockExplorerLink(otherChain, enteredAddress)?.href,
      getBlockExplorerLink(otherChain, savedAddress)?.href,
    ])
  })

  it('lets a keyboard user reach the copy and explorer controls', async () => {
    const user = userEvent.setup()
    render(<SimilarAddressTooltip name={name} savedAddress={savedAddress} enteredAddress={enteredAddress} />)

    await user.tab()
    expect(screen.getByRole('button', { name })).toHaveFocus()
    await user.keyboard('{Enter}')
    await screen.findByText('Address entered:')

    expect(screen.getAllByRole('button', { name: 'Copy address' })[0]).toHaveFocus()
    await user.tab()
    expect(screen.getAllByRole('link')[0]).toHaveFocus()
  })
})
