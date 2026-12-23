import { faker } from '@faker-js/faker'
import { fireEvent, waitFor, screen } from '@testing-library/react'
import { render } from '@/tests/test-utils'
import { openProTag } from '@/tests/proTag'
import WorkspaceNoteInput from '..'
import * as analytics from '@/services/analytics'
import type { WorkspaceNoteAccessState } from '../../../types'
import { WORKSPACE_NOTE_DELETE_WINDOW_MINUTES } from '../../../constants'
import { SAFE_PRO_EVENTS } from '@/services/analytics/events/safe-pro'
import {
  MixpanelEventParams,
  PlanSelectionEntryPoint,
  UpgradeFeature,
  UpgradeLocation,
} from '@/services/analytics/mixpanel-events'

// Mock analytics
jest.mock('@/services/analytics', () => ({
  trackEvent: jest.fn(),
}))
jest.mock('@/hooks/useChainId', () => ({ __esModule: true, default: jest.fn() }))
jest.mock('../../../public/hooks/useIsWorkspacePro', () => ({ useIsWorkspacePro: jest.fn() }))
jest.mock('@/services/analytics/events/modals', () => ({
  ...jest.requireActual('@/services/analytics/events/modals'),
  MODALS_EVENTS: {
    SUBMIT_WORKSPACE_NOTE: { category: 'modals', action: 'submit_workspace_note' },
  },
}))

const mockUseChainId = jest.requireMock('@/hooks/useChainId').default as jest.Mock
const mockUseIsWorkspacePro = jest.requireMock('../../../public/hooks/useIsWorkspacePro').useIsWorkspacePro as jest.Mock
const CHAIN_ID = faker.string.numeric(3)

const promptWithoutPro = {
  [MixpanelEventParams.FEATURE]: UpgradeFeature.WORKSPACE_NOTES,
  [MixpanelEventParams.LOCATION]: UpgradeLocation.TX_FLOW_NOTE,
  [MixpanelEventParams.CHAIN_ID]: CHAIN_ID,
}
const lockedPlanPrompt = { ...promptWithoutPro, [MixpanelEventParams.WORKSPACE_PRO]: false }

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
    return screen.getByLabelText('Transaction note') as HTMLInputElement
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
    mockUseChainId.mockReturnValue(CHAIN_ID)
    mockUseIsWorkspacePro.mockReturnValue(undefined)
    accessState = accessStateBuilder()
  })

  it('should render with default empty value', () => {
    render(<WorkspaceNoteInput onChange={mockOnChange} accessState={accessState} />)

    const input = screen.getByLabelText('Transaction note') as HTMLInputElement
    expect(input).toBeInTheDocument()
    expect(input).toHaveValue('')
    expect(input).toHaveAttribute('placeholder', expect.stringMatching(/^Optional/))
    expect(screen.getByText('0/280')).toBeInTheDocument()
  })

  it('should say who reads the note and that it can only be deleted, for the delete window', () => {
    render(<WorkspaceNoteInput onChange={mockOnChange} accessState={accessState} />)

    expect(screen.getByText('Transaction note')).toBeInTheDocument()
    expect(screen.getByTestId('tx-note-alert')).toHaveTextContent(
      `Only members of ${accessState.workspaceName} can read this. You can delete it for ${WORKSPACE_NOTE_DELETE_WINDOW_MINUTES} minutes, but not edit it.`,
    )
  })

  it('should call onChange when user types', async () => {
    render(<WorkspaceNoteInput onChange={mockOnChange} accessState={accessState} />)

    const input = screen.getByLabelText('Transaction note') as HTMLInputElement

    fireEvent.change(input, { target: { value: 'Test note' } })

    await waitFor(() => {
      expect(mockOnChange).toHaveBeenCalledWith('Test note')
      expect(input).toHaveValue('Test note')
    })
  })

  it('should update character counter as user types', async () => {
    render(<WorkspaceNoteInput onChange={mockOnChange} accessState={accessState} />)

    const input = screen.getByLabelText('Transaction note') as HTMLInputElement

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

    const input = screen.getByLabelText('Transaction note') as HTMLInputElement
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

    const input = screen.getByLabelText('Transaction note') as HTMLInputElement

    fireEvent.focus(input)
    fireEvent.blur(input)

    expect(analytics.trackEvent).not.toHaveBeenCalled()
  })

  it('should not track analytics when note is empty on blur', async () => {
    render(<WorkspaceNoteInput onChange={mockOnChange} accessState={accessState} />)

    const input = screen.getByLabelText('Transaction note') as HTMLInputElement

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

    const input = screen.getByLabelText('Transaction note') as HTMLInputElement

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

    const input = screen.getByLabelText('Transaction note') as HTMLInputElement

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

      fireEvent.change(screen.getByLabelText('Transaction note'), { target: { value: faker.lorem.words(2) } })

      expect(screen.getByTestId('tx-note-outside-signers')).toHaveTextContent(
        '2 signers are not in this Workspace and will not see this note.',
      )
      expect(screen.getByRole('link', { name: 'Invite' })).toHaveAttribute('href', `/spaces/members?spaceId=${spaceId}`)
    })

    it('disables the field for a signed-out user, leaving sign-in to the Safe page', () => {
      const { workspaceName } = renderWith({ access: 'signedOut' })

      expect(screen.getByRole('textbox', { name: 'Transaction note' })).toBeDisabled()
      expect(screen.queryByRole('button')).not.toBeInTheDocument()
      expect(screen.queryByLabelText('Safe Pro')).not.toBeInTheDocument()
      expect(screen.getByTestId('tx-note-alert')).toHaveTextContent(
        `Only members of ${workspaceName} can write and read its notes.`,
      )
    })

    it('disables the field and offers the free trial from its PRO tag when the plan of the Workspace has no notes', async () => {
      mockUseIsWorkspacePro.mockReturnValue(false)
      const { workspaceName, planName } = renderWith({ access: 'lockedPlan' })

      expect(screen.getByRole('textbox', { name: 'Transaction note' })).toBeDisabled()
      expect(screen.getByTestId('tx-note-alert').textContent).toBe(
        `Notes are now private and part of Safe Pro. ${workspaceName} is on ${planName}.`,
      )
      expect(await openProTag()).toHaveAttribute('href', '/welcome/spaces')
    })

    it('tags a locked field Pro without an offer when the plan of the Workspace is unknown, as with Safe Pro off', () => {
      mockUseIsWorkspacePro.mockReturnValue(undefined)
      renderWith({ access: 'lockedPlan' })

      expect(screen.getByRole('img', { name: 'Safe Pro' })).toBeInTheDocument()
      expect(screen.queryByTestId('pro-tag')).not.toBeInTheDocument()
      expect(screen.queryByRole('button')).not.toBeInTheDocument()
    })

    it('disables the field for a Safe outside a Workspace and titles its PRO tag card with notes for the team', async () => {
      renderWith({ access: 'noWorkspace', spaceId: null })

      expect(screen.getByRole('textbox', { name: 'Transaction note' })).toBeDisabled()
      expect(screen.getByTestId('tx-note-alert').textContent).toBe(
        'Notes are now private and part of Safe Pro, for Safe accounts in a Workspace.',
      )
      const tryForFree = await openProTag()
      expect(screen.getByText('Add notes so your team knows what each transaction is for')).toBeInTheDocument()
      expect(tryForFree).toHaveAttribute('href', '/welcome/spaces')
      expect(tryForFree).toHaveAttribute('target', '_blank')
    })
  })

  describe('upgrade prompt analytics', () => {
    it.each([
      ['lockedPlan', false, lockedPlanPrompt],
      ['noWorkspace', undefined, promptWithoutPro],
    ] as const)(
      'tracks the locked field once as a Workspace notes upgrade prompt when access is %s and Workspace Pro is %s',
      (access, isWorkspacePro, prompt) => {
        mockUseIsWorkspacePro.mockReturnValue(isWorkspacePro)
        const { rerender } = render(
          <WorkspaceNoteInput onChange={mockOnChange} accessState={accessStateBuilder({ access })} />,
        )
        rerender(<WorkspaceNoteInput onChange={mockOnChange} accessState={accessStateBuilder({ access })} />)

        expect(analytics.trackEvent).toHaveBeenCalledTimes(1)
        expect(analytics.trackEvent).toHaveBeenCalledWith(SAFE_PRO_EVENTS.UPGRADE_PROMPT_VIEWED, prompt)
      },
    )

    it('tracks no upgrade prompt for a locked field whose plan is unknown, as with Safe Pro off', () => {
      mockUseIsWorkspacePro.mockReturnValue(undefined)

      render(<WorkspaceNoteInput onChange={mockOnChange} accessState={accessStateBuilder({ access: 'lockedPlan' })} />)

      expect(analytics.trackEvent).not.toHaveBeenCalled()
    })

    it.each(['ready', 'signedOut'] as const)('tracks no upgrade prompt when access is %s', (access) => {
      render(<WorkspaceNoteInput onChange={mockOnChange} accessState={accessStateBuilder({ access })} />)

      expect(analytics.trackEvent).not.toHaveBeenCalled()
    })

    it('tracks the start of plan selection from "Try for free"', async () => {
      mockUseIsWorkspacePro.mockReturnValue(undefined)
      render(
        <WorkspaceNoteInput
          onChange={mockOnChange}
          accessState={accessStateBuilder({ access: 'noWorkspace', spaceId: null })}
        />,
      )

      fireEvent.click(await openProTag())

      expect(analytics.trackEvent).toHaveBeenCalledWith(SAFE_PRO_EVENTS.PLAN_SELECTION_STARTED, {
        [MixpanelEventParams.ENTRY_POINT]: PlanSelectionEntryPoint.UPGRADE_PROMPT,
        ...promptWithoutPro,
      })
    })
  })
})
