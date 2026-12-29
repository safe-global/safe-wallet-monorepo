import { faker } from '@faker-js/faker'
import { http, HttpResponse } from 'msw'
import { TxModalContext } from '@/components/tx-flow'
import { GATEWAY_URL } from '@/config/gateway'
import { chainBuilder } from '@/tests/builders/chains'
import { server } from '@/tests/server'
import { fakerChecksummedAddress, renderWithUserEvent, screen } from '@/tests/test-utils'
import type { AllowlistChangeBlock } from '../../../AllowlistDrawer/resolveState'
import ChangeBlockAlert from '../ChangeBlockAlert'

const SAFE = { chainId: '11155111', address: fakerChecksummedAddress() }

const renderAlert = (block: AllowlistChangeBlock) => {
  const setTxFlow = jest.fn()
  const push = jest.fn()
  const view = renderWithUserEvent(
    <TxModalContext.Provider value={{ txFlow: undefined, setTxFlow, setFullWidth: jest.fn() }}>
      <ChangeBlockAlert block={block} safe={SAFE} />
    </TxModalContext.Provider>,
    { routerProps: { push } },
  )
  return { ...view, setTxFlow, push }
}

describe('ChangeBlockAlert', () => {
  it('should, when a queued transaction is in the way, close the flow and open the page of that transaction from the link', async () => {
    const chain = chainBuilder().with({ chainId: SAFE.chainId, shortName: 'sep' }).build()
    server.use(http.get(`${GATEWAY_URL}/v2/chains`, () => HttpResponse.json({ results: [chain] })))
    const safeTxHash = faker.string.hexadecimal({ length: 64, casing: 'lower' })
    const { user, setTxFlow, push } = renderAlert({ reason: 'guard-queued', safeTxHash })

    await user.click(await screen.findByRole('button', { name: 'View transaction' }))

    expect(setTxFlow).toHaveBeenCalledWith(undefined)
    expect(push).toHaveBeenCalledWith(
      expect.objectContaining({
        pathname: '/transactions/tx',
        query: expect.objectContaining({ safe: `sep:${SAFE.address}`, id: safeTxHash }),
      }),
    )
  })

  it("should, when the Safe's queue could not be read, read it again on Retry", async () => {
    const retry = jest.fn()
    const { user, setTxFlow } = renderAlert({ reason: 'failed', retry })

    expect(screen.getByRole('alert')).toHaveTextContent("Couldn't check the Safe's queue.")
    await user.click(screen.getByRole('button', { name: 'Retry' }))

    expect(retry).toHaveBeenCalledTimes(1)
    expect(setTxFlow).not.toHaveBeenCalled()
  })
})
