import { faker } from '@faker-js/faker'
import { http, HttpResponse } from 'msw'
import {
  cgwApi as workspaceNotesApi,
  type SpaceProposeTransactionDto,
  type WorkspaceNoteDto,
} from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import { GATEWAY_URL } from '@/config/gateway'
import { trackEvent } from '@/services/analytics'
import { TX_NOTE_EVENTS } from '@/services/analytics/events/tx-notes'
import { MixpanelEventParams } from '@/services/analytics/mixpanel-events'
import { makeStore } from '@/store'
import { server } from '@/tests/server'
import { fakerChecksummedAddress } from '@/tests/test-utils'
import { transactionDetailsBuilder } from '@/tests/builders/transactionDetails'
import { workspaceNoteBuilder } from '@/tests/builders/workspaceNote'

vi.mock('@/services/analytics', async () => ({
  ...(await vi.importActual('@/services/analytics')),
  trackEvent: vi.fn(),
}))

const SPACE_ID = faker.string.uuid()
const CHAIN_ID = faker.string.numeric(3)
const SAFE_ADDRESS = fakerChecksummedAddress()

const proposal = (): SpaceProposeTransactionDto => ({
  to: fakerChecksummedAddress(),
  value: '0',
  nonce: '0',
  operation: 0,
  safeTxGas: '0',
  baseGas: '0',
  gasPrice: '0',
  gasToken: fakerChecksummedAddress(),
  safeTxHash: faker.string.hexadecimal({ length: 64 }),
  sender: fakerChecksummedAddress(),
  workspaceNote: faker.lorem.sentence(),
})

const proposeAnsweringWith = async (workspaceNote: WorkspaceNoteDto | null) => {
  server.use(
    http.post(`${GATEWAY_URL}/v1/spaces/${SPACE_ID}/transactions/${CHAIN_ID}/${SAFE_ADDRESS}/propose`, () =>
      HttpResponse.json({ ...transactionDetailsBuilder().build(), workspaceNote }),
    ),
  )
  await makeStore({}).dispatch(
    workspaceNotesApi.endpoints.spaceTransactionsProposeTransactionV1.initiate(
      { spaceId: SPACE_ID, chainId: CHAIN_ID, safeAddress: SAFE_ADDRESS, spaceProposeTransactionDto: proposal() },
      { track: false },
    ),
  )
}

describe('Workspace note added tracking', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('tracks a note the gateway saved with the proposal, with the chain and the Pro flag only', async () => {
    await proposeAnsweringWith(workspaceNoteBuilder().build())

    expect(trackEvent).toHaveBeenCalledTimes(1)
    expect(trackEvent).toHaveBeenCalledWith(TX_NOTE_EVENTS.WORKSPACE_NOTE_ADDED, {
      [MixpanelEventParams.CHAIN_ID]: CHAIN_ID,
      [MixpanelEventParams.WORKSPACE_PRO]: true,
    })
  })

  it('does not track a proposal whose note the gateway did not save', async () => {
    await proposeAnsweringWith(null)

    expect(trackEvent).not.toHaveBeenCalledWith(TX_NOTE_EVENTS.WORKSPACE_NOTE_ADDED, expect.anything())
  })
})
