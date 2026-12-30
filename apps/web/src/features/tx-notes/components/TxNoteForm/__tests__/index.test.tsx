import type { Mock } from 'vitest'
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

vi.mock('../../../public/hooks/useWorkspaceNote', () => ({ useWorkspaceNote: vi.fn() }))
vi.mock('../../../hooks/useWorkspaceNoteAccess', () => ({ useWorkspaceNoteAccess: vi.fn() }))

const mockUseHasFeature = vi.spyOn(useChainsHooks, 'useHasFeature')
const mockUseWorkspaceNote = (await import('../../../public/hooks/useWorkspaceNote')).useWorkspaceNote as Mock
const mockUseWorkspaceNoteAccess = (await import('../../../hooks/useWorkspaceNoteAccess'))
  .useWorkspaceNoteAccess as Mock

const readyAccess = () => ({
  access: 'ready',
  spaceId: faker.string.uuid(),
  workspaceName: faker.company.name(),
  planName: faker.word.noun(),
  outsideSigners: 0,
})

describe('TxNoteForm', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockUseHasFeature.mockReturnValue(true)
    mockUseWorkspaceNote.mockReturnValue({ note: undefined, noteRef: undefined })
    mockUseWorkspaceNoteAccess.mockReturnValue(readyAccess())
  })

  it('shows the Workspace note input when creating a transaction', () => {
    render(<TxNoteForm isCreation onChange={vi.fn()} />)

    expect(screen.getByRole('textbox', { name: 'Transaction note' })).toBeInTheDocument()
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
    fireEvent.change(screen.getByRole('textbox', { name: 'Transaction note' }), { target: { value: text } })

    rerender(<Flow onReview={false} />)
    rerender(<Flow onReview />)

    expect(screen.getByRole('textbox', { name: 'Transaction note' })).toHaveValue(text)
    expect(screen.getByText(`${text.length}/${WORKSPACE_NOTE_MAX_LENGTH}`)).toBeInTheDocument()
  })

  it('shows nothing while what the user can do with a note is unknown', () => {
    mockUseWorkspaceNoteAccess.mockReturnValue(undefined)

    const { container } = render(<TxNoteForm isCreation onChange={vi.fn()} />)

    expect(container).toBeEmptyDOMElement()
  })

  it('shows no note input when creating a transaction with WORKSPACE_NOTES off, as CGW rejects public notes', () => {
    mockUseHasFeature.mockReturnValue(false)

    const { container } = render(<TxNoteForm isCreation onChange={vi.fn()} />)

    expect(container).toBeEmptyDOMElement()
    expect(mockUseWorkspaceNoteAccess).not.toHaveBeenCalled()
  })

  it('shows the note of an existing transaction as read-only text', () => {
    const note = faker.lorem.sentence()
    const txDetails = transactionDetailsBuilder().with({ note }).build()

    render(<TxNoteForm isCreation={false} txDetails={txDetails} onChange={vi.fn()} />)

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

    render(<TxNoteForm isCreation={false} txDetails={txDetails} onChange={vi.fn()} />)

    expect(screen.getByTestId('tx-note')).toHaveTextContent(note.text ?? '')
  })

  it('renders nothing for an existing transaction without a note', () => {
    const txDetails = transactionDetailsBuilder().with({ note: null }).build()

    const { container } = render(<TxNoteForm isCreation={false} txDetails={txDetails} onChange={vi.fn()} />)

    expect(container).toBeEmptyDOMElement()
  })
})
