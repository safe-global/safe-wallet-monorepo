import { faker } from '@faker-js/faker'
import type { ReactNode } from 'react'
import { act, renderHook } from '@/tests/test-utils'
import WorkspaceNoteDraftProvider from '../../components/WorkspaceNoteDraftProvider'
import { useGetWorkspaceNoteProposal, useWorkspaceNoteDraft } from '../useWorkspaceNoteDraft'
import * as useChainsHooks from '@/hooks/useChains'

const mockUseHasFeature = jest.spyOn(useChainsHooks, 'useHasFeature')

const SPACE_ID = faker.string.uuid()

const wrapper = ({ children }: { children: ReactNode }) => (
  <WorkspaceNoteDraftProvider>{children}</WorkspaceNoteDraftProvider>
)

const renderDraft = ({
  spaceId = SPACE_ID,
  withProvider = true,
}: {
  spaceId?: string | null
  withProvider?: boolean
} = {}) =>
  renderHook(() => ({ draft: useWorkspaceNoteDraft(), getProposal: useGetWorkspaceNoteProposal() }), {
    wrapper: withProvider ? wrapper : undefined,
    routerProps: { query: spaceId ? { spaceId } : {} },
  })

describe('useWorkspaceNoteDraft', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockUseHasFeature.mockReturnValue(true)
  })

  it('proposes the trimmed draft with the Workspace of the URL', () => {
    const text = faker.lorem.sentence()
    const { result } = renderDraft()

    act(() => result.current.draft.setDraft(`  ${text} \n`))

    expect(result.current.getProposal()).toEqual({ spaceId: SPACE_ID, text })
  })

  it('reads the latest draft when the proposal is made, not when the hook rendered', () => {
    const { result } = renderDraft()
    const getProposal = result.current.getProposal
    const text = faker.lorem.sentence()

    result.current.draft.setDraft(text)

    expect(getProposal()).toEqual({ spaceId: SPACE_ID, text })
  })

  it.each<[string, { text?: string; enabled?: boolean; spaceId?: string | null }]>([
    ['nothing is written', { text: ' ' }],
    ['WORKSPACE_NOTES is off', { enabled: false }],
    ['the Safe is open outside a Workspace', { spaceId: null }],
  ])('proposes no note when %s', (_, { text = faker.lorem.sentence(), enabled = true, spaceId }) => {
    mockUseHasFeature.mockReturnValue(enabled)
    const { result } = renderDraft({ spaceId })

    act(() => result.current.draft.setDraft(text))

    expect(result.current.getProposal()).toBeUndefined()
  })

  it('drops the draft outside a tx flow', () => {
    const { result } = renderDraft({ withProvider: false })

    act(() => result.current.draft.setDraft(faker.lorem.sentence()))

    expect(result.current.draft.getDraft()).toBe('')
    expect(result.current.getProposal()).toBeUndefined()
  })

  it('keeps a separate draft per tx flow', () => {
    const first = renderDraft()
    const second = renderDraft()
    const text = faker.lorem.sentence()

    act(() => first.result.current.draft.setDraft(text))

    expect(first.result.current.draft.getDraft()).toBe(text)
    expect(second.result.current.draft.getDraft()).toBe('')
  })
})
