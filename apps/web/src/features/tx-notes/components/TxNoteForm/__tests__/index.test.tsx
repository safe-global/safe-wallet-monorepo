import { faker } from '@faker-js/faker'
import { fireEvent } from '@testing-library/react'
import { render, screen } from '@/tests/test-utils'
import { transactionDetailsBuilder } from '@/tests/builders/transactionDetails'
import { workspaceNoteBuilder } from '@/tests/builders/workspaceNote'
import TxNoteForm from '..'
import WorkspaceNoteDraftProvider from '../../../public/components/WorkspaceNoteDraftProvider'
import { useWorkspaceNoteDraft } from '../../../public/hooks/useWorkspaceNoteDraft'
import { WORKSPACE_NOTE_MAX_LENGTH } from '../../../constants'
import * as useChainsHooks from '@/hooks/useChains'

jest.mock('../../../public/hooks/useWorkspaceNote', () => ({ useWorkspaceNote: jest.fn() }))
jest.mock('../../../hooks/useWorkspaceNoteAccess', () => ({ useWorkspaceNoteAccess: jest.fn() }))

const mockUseHasFeature = jest.spyOn(useChainsHooks, 'useHasFeature')
const mockUseWorkspaceNote = jest.requireMock('../../../public/hooks/useWorkspaceNote').useWorkspaceNote as jest.Mock
const mockUseWorkspaceNoteAccess = jest.requireMock('../../../hooks/useWorkspaceNoteAccess')
  .useWorkspaceNoteAccess as jest.Mock

const readyAccess = () => ({
  access: 'ready',
  spaceId: faker.string.uuid(),
  workspaceName: faker.company.name(),
  planName: faker.word.noun(),
  outsideSigners: 0,
})

describe('TxNoteForm', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockUseHasFeature.mockReturnValue(true)
    mockUseWorkspaceNote.mockReturnValue({ note: undefined, noteRef: undefined })
    mockUseWorkspaceNoteAccess.mockReturnValue(readyAccess())
  })

  it('shows the Workspace note input when creating a transaction', () => {
    render(<TxNoteForm isCreation onChange={jest.fn()} />)

    expect(screen.getByRole('textbox', { name: 'Workspace note' })).toBeInTheDocument()
  })

  it('shows the draft again when the Review step mounts after Back', () => {
    const text = faker.lorem.words(3)
    const ReviewStep = () => {
      const { setDraft } = useWorkspaceNoteDraft()
      return <TxNoteForm isCreation onChange={setDraft} />
    }
    const Flow = ({ onReview }: { onReview: boolean }) => (
      <WorkspaceNoteDraftProvider>{onReview && <ReviewStep />}</WorkspaceNoteDraftProvider>
    )
    const { rerender } = render(<Flow onReview />)
    fireEvent.change(screen.getByRole('textbox', { name: 'Workspace note' }), { target: { value: text } })

    rerender(<Flow onReview={false} />)
    rerender(<Flow onReview />)

    expect(screen.getByRole('textbox', { name: 'Workspace note' })).toHaveValue(text)
    expect(screen.getByText(`${text.length}/${WORKSPACE_NOTE_MAX_LENGTH}`)).toBeInTheDocument()
  })

  it('shows nothing while what the user can do with a note is unknown', () => {
    mockUseWorkspaceNoteAccess.mockReturnValue(undefined)

    const { container } = render(<TxNoteForm isCreation onChange={jest.fn()} />)

    expect(container).toBeEmptyDOMElement()
  })

  it('falls back to the public note input with WORKSPACE_NOTES off', () => {
    mockUseHasFeature.mockReturnValue(false)

    render(<TxNoteForm isCreation onChange={jest.fn()} />)

    expect(screen.queryByRole('textbox', { name: 'Workspace note' })).not.toBeInTheDocument()
    expect(screen.getByRole('textbox')).toBeInTheDocument()
    expect(mockUseWorkspaceNoteAccess).not.toHaveBeenCalled()
  })

  it('shows the note of an existing transaction as read-only text', () => {
    const note = faker.lorem.sentence()
    const txDetails = transactionDetailsBuilder().with({ note }).build()

    render(<TxNoteForm isCreation={false} txDetails={txDetails} onChange={jest.fn()} />)

    expect(screen.getByTestId('tx-note')).toHaveTextContent(note)
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
  })

  it('shows the Workspace note of an existing transaction without a public note', () => {
    const note = workspaceNoteBuilder().build()
    mockUseWorkspaceNote.mockReturnValue({
      note,
      noteRef: { spaceId: faker.string.uuid(), chainId: note.chainId, safeTxHash: note.safeTxHash },
    })
    const txDetails = transactionDetailsBuilder().with({ note: null }).build()

    render(<TxNoteForm isCreation={false} txDetails={txDetails} onChange={jest.fn()} />)

    expect(screen.getByTestId('tx-note')).toHaveTextContent(note.text ?? '')
  })

  it('renders nothing for an existing transaction without a note', () => {
    const txDetails = transactionDetailsBuilder().with({ note: null }).build()

    const { container } = render(<TxNoteForm isCreation={false} txDetails={txDetails} onChange={jest.fn()} />)

    expect(container).toBeEmptyDOMElement()
  })
})
