import { faker } from '@faker-js/faker'
import { fireEvent, waitFor, screen } from '@testing-library/react'
import { render } from '@/tests/test-utils'
import WorkspaceNoteInput from '..'
import * as analytics from '@/services/analytics'
import type { WorkspaceNoteAccessState } from '../../../types'
import { WORKSPACE_NOTE_DELETE_WINDOW_MINUTES } from '../../../constants'

// Mock analytics
jest.mock('@/services/analytics', () => ({
  trackEvent: jest.fn(),
}))
jest.mock('@/services/analytics/events/modals', () => ({
  ...jest.requireActual('@/services/analytics/events/modals'),
  MODALS_EVENTS: {
    SUBMIT_WORKSPACE_NOTE: { category: 'modals', action: 'submit_workspace_note' },
  },
}))

const accessStateBuilder = (overrides: Partial<WorkspaceNoteAccessState> = {}): WorkspaceNoteAccessState => ({
  access: 'ready',
  spaceId: faker.string.uuid(),
  workspaceName: faker.company.name(),
  planName: faker.word.noun(),
  outsideSigners: 0,
  ...overrides,
})

describe('WorkspaceNoteInput', () => {
  const mockOnChange = jest.fn()
  let accessState: WorkspaceNoteAccessState

  // Helper functions to reduce code duplication
  const setupInput = () => {
    render(<WorkspaceNoteInput onChange={mockOnChange} accessState={accessState} />)
    return screen.getByLabelText('Workspace note') as HTMLInputElement
  }

  const changeAndBlur = (input: HTMLInputElement, value: string) => {
    fireEvent.change(input, { target: { value } })
    fireEvent.blur(input)
  }

  const expectTrackEventCalls = async (count: number) => {
    await waitFor(() => {
      expect(analytics.trackEvent).toHaveBeenCalledTimes(count)
    })
  }

  beforeEach(() => {
    jest.clearAllMocks()
    accessState = accessStateBuilder()
  })

  it('should render with default empty value', () => {
    render(<WorkspaceNoteInput onChange={mockOnChange} accessState={accessState} />)

    const input = screen.getByLabelText('Workspace note') as HTMLInputElement
    expect(input).toBeInTheDocument()
    expect(input).toHaveValue('')
    expect(input).toHaveAttribute('placeholder', expect.stringMatching(/^Optional/))
    expect(screen.getByText('0/280')).toBeInTheDocument()
  })

  it('should say who reads the note and that it can only be deleted, for the delete window', () => {
    render(<WorkspaceNoteInput onChange={mockOnChange} accessState={accessState} />)

    expect(screen.getByText('Workspace note')).toBeInTheDocument()
    expect(screen.getByTestId('tx-note-alert')).toHaveTextContent(
      `Only members of ${accessState.workspaceName} can read this. You can delete it for ${WORKSPACE_NOTE_DELETE_WINDOW_MINUTES} minutes, but not edit it.`,
    )
  })

  it('should call onChange when user types', async () => {
    render(<WorkspaceNoteInput onChange={mockOnChange} accessState={accessState} />)

    const input = screen.getByLabelText('Workspace note') as HTMLInputElement

    fireEvent.change(input, { target: { value: 'Test note' } })

    await waitFor(() => {
      expect(mockOnChange).toHaveBeenCalledWith('Test note')
      expect(input).toHaveValue('Test note')
    })
  })

  it('should update character counter as user types', async () => {
    render(<WorkspaceNoteInput onChange={mockOnChange} accessState={accessState} />)

    const input = screen.getByLabelText('Workspace note') as HTMLInputElement

    fireEvent.change(input, { target: { value: 'Hello' } })

    await waitFor(() => {
      expect(screen.getByText('5/280')).toBeInTheDocument()
    })

    fireEvent.change(input, { target: { value: 'Hello World' } })

    await waitFor(() => {
      expect(screen.getByText('11/280')).toBeInTheDocument()
    })
  })

  it('should enforce maximum length of 280 characters', async () => {
    render(<WorkspaceNoteInput onChange={mockOnChange} accessState={accessState} />)

    const input = screen.getByLabelText('Workspace note') as HTMLInputElement
    const longText = 'a'.repeat(300)

    fireEvent.change(input, { target: { value: longText } })

    await waitFor(() => {
      expect(input).toHaveValue('a'.repeat(280))
      expect(mockOnChange).toHaveBeenCalledWith('a'.repeat(280))
      expect(screen.getByText('280/280')).toBeInTheDocument()
    })
  })

  it('should not track analytics on focus without changes', () => {
    render(<WorkspaceNoteInput onChange={mockOnChange} accessState={accessState} />)

    const input = screen.getByLabelText('Workspace note') as HTMLInputElement

    fireEvent.focus(input)
    fireEvent.blur(input)

    expect(analytics.trackEvent).not.toHaveBeenCalled()
  })

  it('should not track analytics when note is empty on blur', async () => {
    render(<WorkspaceNoteInput onChange={mockOnChange} accessState={accessState} />)

    const input = screen.getByLabelText('Workspace note') as HTMLInputElement

    // Type and then clear
    fireEvent.change(input, { target: { value: 'Test' } })
    fireEvent.change(input, { target: { value: '' } })
    fireEvent.blur(input)

    await waitFor(() => {
      expect(analytics.trackEvent).not.toHaveBeenCalled()
    })
  })

  it('should track analytics when note is changed and non-empty on blur', async () => {
    render(<WorkspaceNoteInput onChange={mockOnChange} accessState={accessState} />)

    const input = screen.getByLabelText('Workspace note') as HTMLInputElement

    fireEvent.change(input, { target: { value: 'Test note' } })
    fireEvent.blur(input)

    await waitFor(() => {
      expect(analytics.trackEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          category: 'modals',
          action: 'submit_workspace_note',
        }),
      )
    })
  })

  it('should reset isDirty state on focus', async () => {
    const input = setupInput()

    // First change and blur
    changeAndBlur(input, 'First note')
    await expectTrackEventCalls(1)

    // Focus again (should reset isDirty)
    fireEvent.focus(input)

    // Blur without changes (should not track again)
    fireEvent.blur(input)

    await expectTrackEventCalls(1) // Still 1, not 2
  })

  it('should track analytics again after refocusing and making new changes', async () => {
    const input = setupInput()

    // First change and blur
    changeAndBlur(input, 'First')
    await expectTrackEventCalls(1)

    // Focus and make another change
    fireEvent.focus(input)
    changeAndBlur(input, 'First Second')

    await expectTrackEventCalls(2)
  })

  it('should allow clearing the input', async () => {
    render(<WorkspaceNoteInput onChange={mockOnChange} accessState={accessState} />)

    const input = screen.getByLabelText('Workspace note') as HTMLInputElement

    // Add text
    fireEvent.change(input, { target: { value: 'Some text' } })

    await waitFor(() => {
      expect(input).toHaveValue('Some text')
    })

    // Clear it
    fireEvent.change(input, { target: { value: '' } })

    await waitFor(() => {
      expect(input).toHaveValue('')
      expect(mockOnChange).toHaveBeenCalledWith('')
      expect(screen.getByText('0/280')).toBeInTheDocument()
    })
  })

  describe('when the proposer cannot write a note', () => {
    const renderWith = (overrides: Partial<WorkspaceNoteAccessState>) => {
      const state = accessStateBuilder(overrides)
      render(<WorkspaceNoteInput onChange={mockOnChange} accessState={state} />)
      return state
    }

    it('warns about signers outside the Workspace once there is a note to miss, with an invite link', () => {
      const { spaceId } = renderWith({ outsideSigners: 2 })

      expect(screen.queryByTestId('tx-note-outside-signers')).not.toBeInTheDocument()

      fireEvent.change(screen.getByLabelText('Workspace note'), { target: { value: faker.lorem.words(2) } })

      expect(screen.getByTestId('tx-note-outside-signers')).toHaveTextContent(
        '2 signers are not in this Workspace and will not see this note.',
      )
      expect(screen.getByRole('link', { name: 'Invite' })).toHaveAttribute('href', `/spaces/members?spaceId=${spaceId}`)
    })

    it('disables the field for a signed-out user, leaving sign-in to the Safe page', () => {
      const { workspaceName } = renderWith({ access: 'signedOut' })

      expect(screen.getByRole('textbox', { name: 'Workspace note' })).toBeDisabled()
      expect(screen.queryByRole('button')).not.toBeInTheDocument()
      expect(screen.getByTestId('tx-note-alert')).toHaveTextContent(
        `Only members of ${workspaceName} can write and read its notes.`,
      )
    })

    it('disables the field with an upgrade link to the plans of the Workspace when its plan has no notes', () => {
      const { spaceId, workspaceName, planName } = renderWith({ access: 'lockedPlan' })

      expect(screen.getByRole('textbox', { name: 'Workspace note' })).toBeDisabled()
      expect(screen.getByRole('link', { name: 'Upgrade to Pro' })).toHaveAttribute(
        'href',
        `/spaces/plans?spaceId=${spaceId}`,
      )
      expect(screen.getByTestId('tx-note-alert')).toHaveTextContent(
        `Notes are now private and part of Safe Pro. ${workspaceName} is on ${planName}.`,
      )
    })

    it('disables the field for a Safe outside a Workspace', () => {
      renderWith({ access: 'noWorkspace', spaceId: null })

      expect(screen.getByRole('textbox', { name: 'Workspace note' })).toBeDisabled()
      expect(screen.getByRole('link', { name: 'Explore Safe Pro' })).toBeInTheDocument()
    })

    it.each(['lockedPlan', 'noWorkspace'] as const)(
      'says public notes already written stay readable when access is %s',
      (access) => {
        renderWith({ access })

        expect(screen.getByTestId('tx-note-alert')).toHaveTextContent('Public notes already written stay readable.')
      },
    )
  })
})
