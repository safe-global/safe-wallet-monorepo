import { faker } from '@faker-js/faker'
import type { SafeItem } from '@safe-global/views/hooks/safes/types'
import { isMultiChainSafeItem } from '@/hooks/safes/useAllSafesGrouped'
import { splitPickerSafes } from '../utils'

const keepOrder = () => 0

const safe = (chainId: string, address: string): SafeItem => ({
  chainId,
  address,
  isReadOnly: false,
  isPinned: true,
  lastVisited: 0,
  name: undefined,
})

describe('splitPickerSafes', () => {
  const workspaceAddress = faker.finance.ethereumAddress()
  const myAddress = faker.finance.ethereumAddress()

  it('returns two empty sections for empty inputs', () => {
    expect(splitPickerSafes([], [], keepOrder)).toEqual({ workspaceSafes: [], otherSafes: [] })
  })

  it('puts Workspace Safes in the Workspace section and the rest in the other section', () => {
    const { workspaceSafes, otherSafes } = splitPickerSafes(
      [safe('1', workspaceAddress)],
      [safe('1', myAddress)],
      keepOrder,
    )

    expect(workspaceSafes).toEqual([expect.objectContaining({ chainId: '1', address: workspaceAddress })])
    expect(otherSafes).toEqual([expect.objectContaining({ chainId: '1', address: myAddress })])
  })

  it('lists a Safe that is in both lists only once, in the Workspace section', () => {
    const { workspaceSafes, otherSafes } = splitPickerSafes(
      [safe('1', workspaceAddress)],
      [safe('1', workspaceAddress)],
      keepOrder,
    )

    expect(workspaceSafes).toHaveLength(1)
    expect(otherSafes).toEqual([])
  })

  it('keeps every chain of a Workspace address in one Workspace row', () => {
    const { workspaceSafes, otherSafes } = splitPickerSafes(
      [safe('1', workspaceAddress)],
      [safe('137', workspaceAddress)],
      keepOrder,
    )

    expect(otherSafes).toEqual([])
    expect(workspaceSafes).toHaveLength(1)
    const [row] = workspaceSafes
    expect(isMultiChainSafeItem(row) && row.safes.map((s) => s.chainId).sort()).toEqual(['1', '137'])
  })
})
