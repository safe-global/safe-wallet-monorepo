import { render, screen } from '@/tests/test-utils'
import NoteSection from '../NoteSection'
import { EXPANDED_SECTIONS } from '../../../storyData'

describe('NoteSection', () => {
  it('shows nothing without a note', () => {
    const { container } = render(<NoteSection sections={EXPANDED_SECTIONS} />)

    expect(container).toBeEmptyDOMElement()
  })

  it('shows the Transaction note before the public note, as the transaction page does', () => {
    render(
      <NoteSection
        note={{ text: 'Monthly payroll', author: 'Treasury' }}
        transactionNote={<p>Paying early this month</p>}
        sections={EXPANDED_SECTIONS}
      />,
    )

    const transactionNote = screen.getByText('Paying early this month')
    const publicNote = screen.getByText('Monthly payroll')
    expect(transactionNote.compareDocumentPosition(publicNote) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(screen.getByText('Public note')).toBeInTheDocument()
    expect(screen.getByText('Visible to anyone')).toBeInTheDocument()
  })
})
