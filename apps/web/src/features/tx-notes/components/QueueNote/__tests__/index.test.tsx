import { faker } from '@faker-js/faker'
import type { WorkspaceNoteDto } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import { render, screen } from '@/tests/test-utils'
import { hiddenWorkspaceNoteBuilder, workspaceNoteBuilder } from '@/tests/builders/workspaceNote'
import QueueNote from '..'

const SPACE_ID = faker.string.uuid()

const renderNote = (note: WorkspaceNoteDto | null, props: { href?: string; showText?: boolean } = {}) =>
  render(<QueueNote note={note} spaceId={SPACE_ID} nonce={7} {...props} />)

describe('QueueNote', () => {
  it('renders nothing for a transaction without a note', () => {
    const { container } = renderNote(null)

    expect(container).toBeEmptyDOMElement()
  })

  it('shows an icon that links to the transaction, without the text', () => {
    const note = workspaceNoteBuilder().build()
    const href = faker.internet.url()

    renderNote(note, { href })

    expect(screen.getByRole('link', { name: 'Note for transaction 7' })).toHaveAttribute('href', href)
    expect(screen.queryByText(note.text ?? '')).not.toBeInTheDocument()
  })

  it('shows the text beside the icon on an extra-wide table', () => {
    const note = workspaceNoteBuilder().build()

    renderNote(note, { showText: true })

    expect(screen.getByTestId('queue-note')).toHaveTextContent(note.text ?? '')
  })

  it('shows a lock for a hidden note, never its text, and links to the plans of the Workspace', () => {
    renderNote(hiddenWorkspaceNoteBuilder().build(), { showText: true })

    const link = screen.getByRole('link', { name: 'Hidden note for transaction 7. Upgrade to Pro to read.' })
    expect(link).toHaveAttribute('href', `/spaces/plans?spaceId=${SPACE_ID}`)
    expect(screen.getByTestId('queue-note')).toHaveTextContent('')
  })
})
