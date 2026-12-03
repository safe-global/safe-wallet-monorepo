import { faker } from '@faker-js/faker'
import type { WorkspaceNoteDto } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import type { WorkspaceNoteProposal } from '@/features/tx-notes/public/types'
import { Builder, type IBuilder } from '@/tests/Builder'

export const workspaceNoteBuilder = (): IBuilder<WorkspaceNoteDto> =>
  Builder.new<WorkspaceNoteDto>().with({
    chainId: faker.string.numeric({ length: { min: 1, max: 5 } }),
    safeTxHash: faker.string.hexadecimal({ length: 64, casing: 'lower' }),
    hidden: false,
    text: faker.lorem.sentence(),
    author: faker.person.fullName(),
    createdAt: faker.date.recent().toISOString(),
    isMine: false,
  })

/** A note the Workspace's plan no longer covers: CGW sends no text, author or date */
export const hiddenWorkspaceNoteBuilder = (): IBuilder<WorkspaceNoteDto> =>
  workspaceNoteBuilder().with({ hidden: true, text: null, author: null, createdAt: null, isMine: false })

/** The note a proposer writes, as it goes out with the proposal */
export const workspaceNoteProposalBuilder = (): IBuilder<WorkspaceNoteProposal> =>
  Builder.new<WorkspaceNoteProposal>().with({
    spaceId: faker.string.numeric({ length: { min: 1, max: 6 } }),
    text: faker.lorem.sentence(),
  })
