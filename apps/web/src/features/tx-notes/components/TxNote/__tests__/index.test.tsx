import { faker } from '@faker-js/faker'
import { http, HttpResponse } from 'msw'
import type { WorkspaceNoteDto } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import { FEATURES } from '@safe-global/utils/utils/chains'
import { shortenAddress } from '@safe-global/utils/utils/formatters'
import { GATEWAY_URL } from '@/config/gateway'
import { server } from '@/tests/server'
import { fakerChecksummedAddress, fireEvent, render, screen, waitFor, within } from '@/tests/test-utils'
import { multisigExecutionDetailsBuilder, transactionDetailsBuilder } from '@/tests/builders/transactionDetails'
import { hiddenWorkspaceNoteBuilder, workspaceNoteBuilder } from '@/tests/builders/workspaceNote'
import type { WorkspaceNoteRef } from '../../../public/hooks/useWorkspaceNote'
import * as useChains from '@/hooks/useChains'
import { getStoreInstance } from '@/store'
import { selectNotifications } from '@/store/notificationsSlice'
import { trackEvent } from '@/services/analytics'
import { SAFE_PRO_EVENTS } from '@/services/analytics/events/safe-pro'
import { TX_NOTE_EVENTS } from '@/services/analytics/events/tx-notes'
import {
  MixpanelEventParams,
  PlanSelectionEntryPoint,
  UpgradeFeature,
  UpgradeLocation,
} from '@/services/analytics/mixpanel-events'
import TxNote from '..'

jest.mock('../../../public/hooks/useWorkspaceNote', () => ({ useWorkspaceNote: jest.fn() }))
jest.mock('@/services/exceptions', () => ({ logError: jest.fn() }))
jest.mock('@/services/analytics', () => ({ ...jest.requireActual('@/services/analytics'), trackEvent: jest.fn() }))

const mockUseWorkspaceNote = jest.requireMock('../../../public/hooks/useWorkspaceNote').useWorkspaceNote as jest.Mock
const mockLogError = jest.requireMock('@/services/exceptions').logError as jest.Mock

const noteByProposer = (note: string | null, proposer: string) =>
  transactionDetailsBuilder()
    .with({
      note,
      detailedExecutionInfo: multisigExecutionDetailsBuilder()
        .with({ proposer: { value: proposer } })
        .build(),
    })
    .build()

const noteRefBuilder = (): WorkspaceNoteRef => ({
  spaceId: faker.string.uuid(),
  chainId: faker.string.numeric(3),
  safeTxHash: faker.string.hexadecimal({ length: 64, casing: 'lower' }),
})

const withWorkspaceNote = (note: WorkspaceNoteDto | undefined, noteRef: WorkspaceNoteRef = noteRefBuilder()) => {
  mockUseWorkspaceNote.mockReturnValue({ note, noteRef })
  return noteRef
}

const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60 * 1000).toISOString()

describe('TxNote', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    withWorkspaceNote(undefined)
    jest.spyOn(useChains, 'useHasFeature').mockImplementation((feature) => feature === FEATURES.WORKSPACE_NOTES)
  })

  afterEach(() => jest.restoreAllMocks())

  it('shows the public note as it looked before Workspace notes while they are off', () => {
    jest.spyOn(useChains, 'useHasFeature').mockReturnValue(false)
    const note = faker.lorem.sentence()

    render(<TxNote txDetails={noteByProposer(note, fakerChecksummedAddress())} />)

    expect(screen.getByTestId('tx-note')).toHaveTextContent(note)
    expect(screen.getByTestId('tx-note-tooltip')).toBeInTheDocument()
    expect(screen.queryByTestId('tx-note-block')).not.toBeInTheDocument()
  })

  it('shows a public note as read-only text, labelled public', () => {
    const note = faker.lorem.sentence()

    render(<TxNote txDetails={noteByProposer(note, fakerChecksummedAddress())} />)

    expect(screen.getByTestId('tx-note')).toHaveTextContent(note)
    expect(screen.getByTestId('tx-note-label')).toHaveTextContent('Public note')
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
  })

  it('credits the proposer of a public note', () => {
    const proposer = fakerChecksummedAddress()

    render(<TxNote txDetails={noteByProposer(faker.lorem.sentence(), proposer)} />)

    expect(screen.getByTestId('note-creator')).toHaveTextContent(shortenAddress(proposer))
  })

  it('shows the Workspace note above a public note stored with the transaction', () => {
    const publicText = faker.lorem.sentence()
    const note = workspaceNoteBuilder().build()
    withWorkspaceNote(note)

    render(<TxNote txDetails={noteByProposer(publicText, fakerChecksummedAddress())} />)

    const [workspaceNote, publicNote] = screen.getAllByTestId('tx-note-block')
    expect(within(workspaceNote).getByTestId('tx-note-label')).toHaveTextContent('Transaction note')
    expect(within(workspaceNote).getByTestId('tx-note')).toHaveTextContent(note.text ?? '')
    expect(within(workspaceNote).getByTestId('note-creator')).toHaveTextContent(note.author ?? '')
    expect(within(publicNote).getByTestId('tx-note-label')).toHaveTextContent('Public note')
    expect(within(publicNote).getByTestId('tx-note')).toHaveTextContent(publicText)
  })

  it('says who can read a Workspace note', () => {
    withWorkspaceNote(workspaceNoteBuilder().build())

    render(<TxNote txDetails={noteByProposer(null, fakerChecksummedAddress())} />)

    expect(screen.getByTestId('tx-note-scope')).toHaveTextContent('Members only')
  })

  it.each([
    ['a Workspace note', workspaceNoteBuilder, 'A Safe Pro note. Only members of your Workspace can read it.'],
    ['a hidden note', hiddenWorkspaceNoteBuilder, 'Notes are private and part of Safe Pro, for Safes in a Workspace.'],
  ])(
    'says in the scope tooltip of %s that notes are private to the Workspace on Safe Pro',
    async (_n, builder, hint) => {
      withWorkspaceNote(builder().build())

      render(<TxNote txDetails={noteByProposer(null, fakerChecksummedAddress())} />)
      fireEvent.focus(screen.getByTestId('tx-note-scope'))

      expect(await screen.findByText(new RegExp(hint))).toBeInTheDocument()
    },
  )

  it('says in the scope tooltip of a public note that it stays readable', async () => {
    render(<TxNote txDetails={noteByProposer(faker.lorem.sentence(), fakerChecksummedAddress())} />)
    fireEvent.focus(screen.getByTestId('tx-note-scope'))

    expect(await screen.findByText(/Public notes already written stay readable by anyone\./)).toBeInTheDocument()
  })

  it('credits the caller as "You" on their own note', () => {
    withWorkspaceNote(workspaceNoteBuilder().with({ isMine: true }).build())

    render(<TxNote txDetails={noteByProposer(null, fakerChecksummedAddress())} />)

    expect(screen.getByTestId('note-creator')).toHaveTextContent('You')
  })

  describe('deleting a note', () => {
    const deleteUrl = ({ spaceId, chainId, safeTxHash }: WorkspaceNoteRef) =>
      `${GATEWAY_URL}/v1/spaces/${spaceId}/transactions/notes/${chainId}/${safeTxHash}`

    const renderOwnNote = (minutes: number, isMine = true) => {
      const noteRef = withWorkspaceNote(
        workspaceNoteBuilder()
          .with({ isMine, createdAt: minutesAgo(minutes) })
          .build(),
      )
      render(<TxNote txDetails={noteByProposer(null, fakerChecksummedAddress())} />)
      return noteRef
    }

    const confirmDelete = async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Delete' }))
      fireEvent.click(await screen.findByRole('button', { name: 'Delete note' }))
    }

    it('deletes the note through the Workspace in its first 10 minutes, after confirming', async () => {
      const onDelete = jest.fn()
      const noteRef = renderOwnNote(2)
      server.use(
        http.delete(deleteUrl(noteRef), () => {
          onDelete()
          return new HttpResponse(null, { status: 204 })
        }),
      )

      expect(screen.getByTestId('tx-note-delete')).toHaveTextContent('8 min left to delete')

      fireEvent.click(screen.getByRole('button', { name: 'Delete' }))
      expect(onDelete).not.toHaveBeenCalled()

      fireEvent.click(await screen.findByRole('button', { name: 'Delete note' }))
      await waitFor(() => expect(onDelete).toHaveBeenCalledTimes(1))
      expect(mockLogError).not.toHaveBeenCalled()
    })

    it('logs and reports a delete CGW refuses', async () => {
      const noteRef = renderOwnNote(2)
      server.use(http.delete(deleteUrl(noteRef), () => HttpResponse.json({ message: 'Gone' }, { status: 409 })))

      await confirmDelete()

      await waitFor(() =>
        expect(mockLogError).toHaveBeenCalledWith('823: Error deleting a Workspace note', expect.anything()),
      )
      expect(selectNotifications(getStoreInstance().getState())).toEqual([
        expect.objectContaining({
          variant: 'error',
          message: 'The note could not be deleted. Its delete window may have passed.',
        }),
      ])
    })

    it('offers no delete once the 10 minutes have passed', () => {
      renderOwnNote(15)

      expect(screen.queryByTestId('tx-note-delete')).not.toBeInTheDocument()
    })

    it('offers no delete once the transaction is executed, even inside the 10 minutes', () => {
      withWorkspaceNote(
        workspaceNoteBuilder()
          .with({ isMine: true, createdAt: minutesAgo(2) })
          .build(),
      )

      render(
        <TxNote
          txDetails={{ ...noteByProposer(null, fakerChecksummedAddress()), executedAt: Date.now() - 60 * 1000 }}
        />,
      )

      expect(screen.getByTestId('tx-note-block')).toBeInTheDocument()
      expect(screen.queryByTestId('tx-note-delete')).not.toBeInTheDocument()
    })

    it('offers no delete on a note another member wrote', () => {
      renderOwnNote(2, false)

      expect(screen.queryByTestId('tx-note-delete')).not.toBeInTheDocument()
    })
  })

  it('keeps a link in a note as plain text', () => {
    withWorkspaceNote(
      workspaceNoteBuilder()
        .with({ text: `See ${faker.internet.url()}` })
        .build(),
    )

    render(<TxNote txDetails={noteByProposer(null, fakerChecksummedAddress())} />)

    expect(screen.queryByRole('link')).not.toBeInTheDocument()
  })

  it('hides the text of a note the plan no longer covers, linking to the plans of the Workspace', () => {
    const noteRef = withWorkspaceNote(hiddenWorkspaceNoteBuilder().build())

    render(<TxNote txDetails={noteByProposer(null, fakerChecksummedAddress())} />)

    expect(screen.queryByTestId('tx-note')).not.toBeInTheDocument()
    expect(screen.getByTestId('tx-note-hidden')).toHaveTextContent('Note hidden. Upgrade to Pro to read.')
    expect(screen.getByRole('link', { name: /Upgrade to Pro/ })).toHaveAttribute(
      'href',
      `/spaces/plans?spaceId=${noteRef.spaceId}`,
    )
  })

  it('renders nothing without a note', () => {
    const { container } = render(<TxNote txDetails={noteByProposer(null, fakerChecksummedAddress())} />)

    expect(container).toBeEmptyDOMElement()
  })

  describe('analytics', () => {
    const hiddenNotePrompt = (chainId: string) => ({
      [MixpanelEventParams.FEATURE]: UpgradeFeature.WORKSPACE_NOTES,
      [MixpanelEventParams.LOCATION]: UpgradeLocation.TX_DETAILS_NOTE,
      [MixpanelEventParams.CHAIN_ID]: chainId,
      [MixpanelEventParams.WORKSPACE_PRO]: false,
    })

    it('tracks a readable Workspace note as viewed once, with the chain and the Pro flag only', () => {
      const { chainId } = withWorkspaceNote(workspaceNoteBuilder().with({ hidden: false }).build())
      const txDetails = noteByProposer(null, fakerChecksummedAddress())

      const { rerender } = render(<TxNote txDetails={txDetails} />)
      rerender(<TxNote txDetails={txDetails} />)

      expect(trackEvent).toHaveBeenCalledTimes(1)
      expect(trackEvent).toHaveBeenCalledWith(TX_NOTE_EVENTS.WORKSPACE_NOTE_VIEWED, {
        [MixpanelEventParams.CHAIN_ID]: chainId,
        [MixpanelEventParams.WORKSPACE_PRO]: true,
      })
    })

    it('tracks a hidden note once as a Workspace notes upgrade prompt, not as a viewed note', () => {
      const { chainId } = withWorkspaceNote(hiddenWorkspaceNoteBuilder().build())
      const txDetails = noteByProposer(null, fakerChecksummedAddress())

      const { rerender } = render(<TxNote txDetails={txDetails} />)
      rerender(<TxNote txDetails={txDetails} />)

      expect(trackEvent).toHaveBeenCalledTimes(1)
      expect(trackEvent).toHaveBeenCalledWith(SAFE_PRO_EVENTS.UPGRADE_PROMPT_VIEWED, hiddenNotePrompt(chainId))
    })

    it('tracks the start of plan selection from the Upgrade to Pro link of a hidden note', () => {
      const { chainId } = withWorkspaceNote(hiddenWorkspaceNoteBuilder().build())
      render(<TxNote txDetails={noteByProposer(null, fakerChecksummedAddress())} />)

      fireEvent.click(screen.getByRole('link', { name: /Upgrade to Pro/ }))

      expect(trackEvent).toHaveBeenCalledWith(SAFE_PRO_EVENTS.PLAN_SELECTION_STARTED, {
        [MixpanelEventParams.ENTRY_POINT]: PlanSelectionEntryPoint.UPGRADE_PROMPT,
        ...hiddenNotePrompt(chainId),
      })
    })

    it('tracks nothing for a public note alone', () => {
      render(<TxNote txDetails={noteByProposer(faker.lorem.sentence(), fakerChecksummedAddress())} />)

      expect(trackEvent).not.toHaveBeenCalled()
    })
  })
})
