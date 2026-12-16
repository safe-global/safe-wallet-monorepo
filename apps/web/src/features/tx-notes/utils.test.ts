import { workspaceNoteBuilder } from '@/tests/builders/workspaceNote'
import { getNoteAuthor, getNoteCreatedAt } from './utils'

describe('tx-notes utils', () => {
  describe('getNoteAuthor', () => {
    it('credits the caller as "You"', () => {
      expect(getNoteAuthor(workspaceNoteBuilder().with({ isMine: true }).build())).toBe('You')
    })

    it("returns another member's name", () => {
      expect(getNoteAuthor(workspaceNoteBuilder().with({ isMine: false, author: 'Ada Lovelace' }).build())).toBe(
        'Ada Lovelace',
      )
    })

    it('returns undefined once the author has left the Workspace', () => {
      expect(getNoteAuthor(workspaceNoteBuilder().with({ isMine: false, author: null }).build())).toBeUndefined()
    })
  })

  describe('getNoteCreatedAt', () => {
    it('parses the creation date to a timestamp', () => {
      const createdAt = '2025-11-11T09:40:00.000Z'

      expect(getNoteCreatedAt(workspaceNoteBuilder().with({ createdAt }).build())).toBe(Date.parse(createdAt))
    })

    it.each([null, 'not a date'])('returns undefined for the date %p', (createdAt) => {
      expect(getNoteCreatedAt(workspaceNoteBuilder().with({ createdAt }).build())).toBeUndefined()
    })
  })
})
