import { fakerChecksummedAddress } from '@/tests/test-utils'
import ErrorCodes from '@safe-global/utils/services/exceptions/ErrorCodes'
import {
  VERIFICATION_CANCELLED_MESSAGE,
  getRestoreFailedMessage,
  saveWorkspaceSafes,
  type SaveWorkspaceSafesArgs,
} from '../saveWorkspaceSafes'

const mockLogError = jest.fn()
jest.mock('@/services/exceptions', () => ({
  logError: (...args: unknown[]) => mockLogError(...args),
}))

const safe = () => ({ chainId: '1', address: fakerChecksummedAddress() })
const ok = { data: {} }
const failure = (message: string) => ({ error: { status: 500, data: { message } } })
const elevationRequired = { error: { status: 403, data: { message: 'elevation_required' } } }

const setup = (overrides: Partial<SaveWorkspaceSafesArgs> = {}) => {
  const args: SaveWorkspaceSafesArgs = {
    safesToAdd: [safe()],
    safesToRemove: [safe()],
    addSafes: jest.fn().mockResolvedValue(ok),
    removeSafes: jest.fn().mockResolvedValue(ok),
    ...overrides,
  }
  return args
}

describe('saveWorkspaceSafes', () => {
  beforeEach(() => {
    mockLogError.mockClear()
  })

  it('removes before it adds', async () => {
    const args = setup()

    await expect(saveWorkspaceSafes(args)).resolves.toEqual({ status: 'saved' })

    const removeOrder = (args.removeSafes as jest.Mock).mock.invocationCallOrder[0]
    const addOrder = (args.addSafes as jest.Mock).mock.invocationCallOrder[0]
    expect(removeOrder).toBeLessThan(addOrder)
    expect(args.removeSafes).toHaveBeenCalledWith({ safes: args.safesToRemove })
    expect(args.addSafes).toHaveBeenCalledWith({ safes: args.safesToAdd, addressBookItems: undefined })
  })

  it('saves without calling the add when nothing is checked', async () => {
    const args = setup({ safesToAdd: [] })

    await expect(saveWorkspaceSafes(args)).resolves.toEqual({ status: 'saved' })
    expect(args.addSafes).not.toHaveBeenCalled()
  })

  it('does not add anything when the remove fails', async () => {
    const args = setup({ removeSafes: jest.fn().mockResolvedValue(failure('Remove failed')) })

    await expect(saveWorkspaceSafes(args)).resolves.toMatchObject({ status: 'failed', message: 'Remove failed' })
    expect(args.addSafes).not.toHaveBeenCalled()
  })

  it('asks for verification when the remove needs it, without adding anything', async () => {
    const args = setup({ removeSafes: jest.fn().mockResolvedValue(elevationRequired) })

    await expect(saveWorkspaceSafes(args)).resolves.toEqual({ status: 'elevation-required' })
    expect(args.addSafes).not.toHaveBeenCalled()
  })

  it('asks for verification when an add-only save needs it', async () => {
    const args = setup({ safesToRemove: [], addSafes: jest.fn().mockResolvedValue(elevationRequired) })

    await expect(saveWorkspaceSafes(args)).resolves.toEqual({ status: 'elevation-required' })
    expect(args.addSafes).toHaveBeenCalledTimes(1)
  })

  it('reports an add-only failure without a restore', async () => {
    const args = setup({ safesToRemove: [], addSafes: jest.fn().mockResolvedValue(failure('Add failed')) })

    await expect(saveWorkspaceSafes(args)).resolves.toMatchObject({ status: 'failed', message: 'Add failed' })
    expect(args.addSafes).toHaveBeenCalledTimes(1)
  })

  it('adds the removed Safes back when the add fails', async () => {
    const addSafes = jest.fn().mockResolvedValueOnce(failure('Add failed')).mockResolvedValueOnce(ok)
    const args = setup({ addSafes })

    await expect(saveWorkspaceSafes(args)).resolves.toMatchObject({ status: 'failed', message: 'Add failed' })
    expect(addSafes).toHaveBeenLastCalledWith({ safes: args.safesToRemove })
    expect(mockLogError).not.toHaveBeenCalled()
  })

  it('adds the removed Safes back when the add needs verification that was not completed', async () => {
    const addSafes = jest.fn().mockResolvedValueOnce(elevationRequired).mockResolvedValueOnce(ok)
    const args = setup({ addSafes })

    await expect(saveWorkspaceSafes(args)).resolves.toMatchObject({
      status: 'failed',
      message: VERIFICATION_CANCELLED_MESSAGE,
    })
    expect(addSafes).toHaveBeenLastCalledWith({ safes: args.safesToRemove })
  })

  it('says the Safes are gone and logs the error when they cannot be added back', async () => {
    const restoreFailure = failure('Restore failed')
    const addSafes = jest.fn().mockResolvedValueOnce(failure('Add failed')).mockResolvedValueOnce(restoreFailure)
    const args = setup({ addSafes })

    await expect(saveWorkspaceSafes(args)).resolves.toMatchObject({
      status: 'failed',
      message: `Add failed ${getRestoreFailedMessage(args.safesToRemove)}`,
    })
    expect(mockLogError).toHaveBeenCalledWith(ErrorCodes._662, restoreFailure.error)
  })

  it('says the Safes are gone when the restore also needs verification that was not completed', async () => {
    const addSafes = jest.fn().mockResolvedValue(elevationRequired)
    const args = setup({ addSafes })

    await expect(saveWorkspaceSafes(args)).resolves.toMatchObject({
      status: 'failed',
      message: `${VERIFICATION_CANCELLED_MESSAGE} ${getRestoreFailedMessage(args.safesToRemove)}`,
    })
    expect(addSafes).toHaveBeenCalledTimes(2)
    expect(mockLogError).toHaveBeenCalledWith(ErrorCodes._662, elevationRequired.error)
  })
})

describe('getRestoreFailedMessage', () => {
  it('names each lost address once, so it can be added again by address', () => {
    const address = fakerChecksummedAddress()
    const message = getRestoreFailedMessage([
      { chainId: '1', address },
      { chainId: '137', address },
    ])

    expect(message.split(address)).toHaveLength(2)
    expect(message).toContain('Add them again by address.')
    expect(message).not.toContain('My accounts')
  })
})
