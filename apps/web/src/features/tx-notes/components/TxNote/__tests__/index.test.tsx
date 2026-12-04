import { faker } from '@faker-js/faker'
import { shortenAddress } from '@safe-global/utils/utils/formatters'
import { fakerChecksummedAddress, fireEvent, render, screen, within } from '@/tests/test-utils'
import { multisigExecutionDetailsBuilder, transactionDetailsBuilder } from '@/tests/builders/transactionDetails'
import { HIDDEN_NOTE, PrivateNotesPrototypeProvider } from '../../../public/services/privateNotesPrototype'
import TxNote from '..'

const noteByProposer = (note: string | null, proposer: string) =>
  transactionDetailsBuilder()
    .with({
      note,
      detailedExecutionInfo: multisigExecutionDetailsBuilder()
        .with({ proposer: { value: proposer } })
        .build(),
    })
    .build()

describe('TxNote', () => {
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
    const txDetails = noteByProposer(publicText, fakerChecksummedAddress())
    const text = faker.lorem.sentence()

    render(
      <PrivateNotesPrototypeProvider
        value={{ notes: { [txDetails.txId]: { text, author: 'Ana Ruiz', createdAt: Date.now() } } }}
      >
        <TxNote txDetails={txDetails} />
      </PrivateNotesPrototypeProvider>,
    )

    const [workspaceNote, publicNote] = screen.getAllByTestId('tx-note-block')
    expect(within(workspaceNote).getByTestId('tx-note-label')).toHaveTextContent('Workspace note')
    expect(within(workspaceNote).getByTestId('tx-note')).toHaveTextContent(text)
    expect(within(workspaceNote).getByTestId('note-creator')).toHaveTextContent('Ana Ruiz')
    expect(within(publicNote).getByTestId('tx-note-label')).toHaveTextContent('Public note')
    expect(within(publicNote).getByTestId('tx-note')).toHaveTextContent(publicText)
  })

  it('says who can read a Workspace note', () => {
    const txDetails = noteByProposer(null, fakerChecksummedAddress())

    render(
      <PrivateNotesPrototypeProvider
        value={{ notes: { [txDetails.txId]: { text: faker.lorem.sentence(), author: 'Ana Ruiz', createdAt: 0 } } }}
      >
        <TxNote txDetails={txDetails} />
      </PrivateNotesPrototypeProvider>,
    )

    expect(screen.getByTestId('tx-note-scope')).toHaveTextContent('Members only')
  })

  describe('deleting a note', () => {
    const renderOwnNote = (minutesAgo: number, isMine = true) => {
      const txDetails = noteByProposer(null, fakerChecksummedAddress())
      const deleteNote = jest.fn()
      const createdAt = Date.now() - minutesAgo * 60 * 1000

      render(
        <PrivateNotesPrototypeProvider
          value={{
            notes: { [txDetails.txId]: { text: faker.lorem.sentence(), author: 'You', createdAt, isMine } },
            deleteNote,
          }}
        >
          <TxNote txDetails={txDetails} />
        </PrivateNotesPrototypeProvider>,
      )

      return { txDetails, deleteNote }
    }

    it('lets the author delete a note in its first 10 minutes, after confirming', async () => {
      const { txDetails, deleteNote } = renderOwnNote(2)

      expect(screen.getByTestId('tx-note-delete')).toHaveTextContent('8 min left to delete')

      fireEvent.click(screen.getByRole('button', { name: 'Delete' }))
      expect(deleteNote).not.toHaveBeenCalled()

      fireEvent.click(await screen.findByRole('button', { name: 'Delete note' }))
      expect(deleteNote).toHaveBeenCalledWith(txDetails.txId)
    })

    it('offers no delete once the 10 minutes have passed', () => {
      renderOwnNote(15)

      expect(screen.queryByTestId('tx-note-delete')).not.toBeInTheDocument()
    })

    it('offers no delete on a note another member wrote', () => {
      renderOwnNote(2, false)

      expect(screen.queryByTestId('tx-note-delete')).not.toBeInTheDocument()
    })
  })

  it('keeps a link in a note as plain text', () => {
    const txDetails = noteByProposer(null, fakerChecksummedAddress())

    render(
      <PrivateNotesPrototypeProvider
        value={{
          notes: { [txDetails.txId]: { text: 'See https://example.com', author: 'Ana Ruiz', createdAt: Date.now() } },
        }}
      >
        <TxNote txDetails={txDetails} />
      </PrivateNotesPrototypeProvider>,
    )

    expect(screen.queryByRole('link')).not.toBeInTheDocument()
  })

  it('hides the text of a note the plan no longer covers', () => {
    const txDetails = noteByProposer(null, fakerChecksummedAddress())

    render(
      <PrivateNotesPrototypeProvider value={{ notes: { [txDetails.txId]: HIDDEN_NOTE } }}>
        <TxNote txDetails={txDetails} />
      </PrivateNotesPrototypeProvider>,
    )

    expect(screen.queryByTestId('tx-note')).not.toBeInTheDocument()
    expect(screen.getByTestId('tx-note-hidden')).toHaveTextContent('Note hidden. Upgrade to Pro to read.')
  })

  it('renders nothing without a note', () => {
    const { container } = render(<TxNote txDetails={noteByProposer(null, fakerChecksummedAddress())} />)

    expect(container).toBeEmptyDOMElement()
  })
})
