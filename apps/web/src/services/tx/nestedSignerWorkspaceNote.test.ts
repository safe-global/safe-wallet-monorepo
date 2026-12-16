import { faker } from '@faker-js/faker'
import { workspaceNoteProposalBuilder } from '@/tests/builders/workspaceNote'
import { getChildDeclared } from './nestedSignerDeclared'
import { getChildWorkspaceNote, withChildWorkspaceNote } from './nestedSignerWorkspaceNote'

const randomHash = () => faker.string.hexadecimal({ length: 64, casing: 'lower' })

describe('withChildWorkspaceNote', () => {
  it('exposes the note only while send runs', async () => {
    const hash = randomHash()
    const workspaceNote = workspaceNoteProposalBuilder().build()

    const seen = await withChildWorkspaceNote(hash, workspaceNote, async () => getChildWorkspaceNote(hash))

    expect(seen).toEqual(workspaceNote)
    expect(getChildWorkspaceNote(hash)).toBeUndefined()
  })

  it('removes the note and rethrows when send rejects', async () => {
    const hash = randomHash()
    const error = new Error('rejected')

    await expect(
      withChildWorkspaceNote(hash, workspaceNoteProposalBuilder().build(), () => Promise.reject(error)),
    ).rejects.toBe(error)
    expect(getChildWorkspaceNote(hash)).toBeUndefined()
  })

  it('is not read as the attribution of the same child', async () => {
    const hash = randomHash()

    const seen = await withChildWorkspaceNote(hash, workspaceNoteProposalBuilder().build(), async () =>
      getChildDeclared(hash),
    )

    expect(seen).toBeUndefined()
  })
})
