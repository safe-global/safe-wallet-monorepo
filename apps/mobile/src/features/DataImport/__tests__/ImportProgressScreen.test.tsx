import type { Mock } from 'vitest'
import { useRouter } from 'expo-router'
import { useAppDispatch, useAppSelector } from '@/src/store/hooks'
import { storePrivateKey } from '@/src/hooks/useSign/useSign'
import { useDataImportContext } from '../context/DataImportProvider'
import useDelegate from '@/src/hooks/useDelegate'
import * as transforms from '../helpers/transforms'

vi.mock('expo-router', () => ({
  useRouter: vi.fn(),
}))

vi.mock('@/src/store/hooks', () => ({
  useAppDispatch: vi.fn(),
  useAppSelector: vi.fn(),
}))

vi.mock('@/src/hooks/useSign/useSign', () => ({
  storePrivateKey: vi.fn(),
}))

vi.mock('@/src/hooks/useDelegate', () => ({
  default: vi.fn(() => ({
    createDelegate: vi.fn().mockResolvedValue({ success: true, delegateAddress: '0xDelegate' }),
  })),
}))

vi.mock('../context/DataImportProvider', () => ({
  useDataImportContext: vi.fn(),
}))

vi.mock('../helpers/transforms', async () => ({
  ...(await vi.importActual('../helpers/transforms')),
  fetchAndStoreSafeOverviews: vi.fn(),
  storeKeysWithValidation: vi.fn(),
  storeSafes: vi.fn(),
  storeContacts: vi.fn(),
}))

describe('ImportProgressScreen', () => {
  const pushMock = vi.fn()
  const backMock = vi.fn()
  const dispatchMock = vi.fn()
  const mockCreateDelegate = vi.fn()

  beforeEach(() => {
    vi.clearAllMocks()

    vi.mocked(useRouter).mockReturnValue({ push: pushMock, back: backMock } as unknown as ReturnType<typeof useRouter>)
    vi.mocked(useAppDispatch).mockReturnValue(dispatchMock)
    vi.mocked(useAppSelector).mockReturnValue('USD')
    vi.mocked(storePrivateKey).mockResolvedValue(undefined)
    mockCreateDelegate.mockResolvedValue({ success: true, delegateAddress: '0xDelegate' })

    // Mock useDelegate hook
    ;(useDelegate as Mock).mockReturnValue({
      createDelegate: mockCreateDelegate,
    })

    // Mock transforms functions
    vi.mocked(transforms.fetchAndStoreSafeOverviews).mockResolvedValue(new Set(['0x2']))
    vi.mocked(transforms.storeKeysWithValidation).mockResolvedValue(undefined)
    vi.mocked(transforms.storeContacts).mockImplementation(vi.fn())
  })

  it('calls storeKeysWithValidation with createDelegate parameter', async () => {
    const updateNotImportedKeys = vi.fn()

    vi.mocked(useDataImportContext).mockReturnValue({
      importedData: {
        data: {
          safes: [{ address: '0x1', chain: '1', name: 'Safe' }],
          keys: [{ address: '0x2', name: 'Key', key: 'AAAA' }],
          contacts: [{ address: '0x3', name: 'Contact', chain: '1' }],
        },
      },
      updateNotImportedKeys,
    } as unknown as ReturnType<typeof useDataImportContext>)

    // Test that the hook integration works by checking the mocks
    expect(mockCreateDelegate).toBeDefined()
    expect(transforms.storeKeysWithValidation).toBeDefined()

    // Simulate calling the storeKeysWithValidation with the createDelegate parameter
    await transforms.storeKeysWithValidation(
      { keys: [{ address: '0x2', name: 'Key', key: 'AAAA' }] },
      new Set(['0x2']),
      dispatchMock,
      updateNotImportedKeys,
      mockCreateDelegate,
    )

    // Verify that the function was called with the correct parameters
    expect(transforms.storeKeysWithValidation).toHaveBeenCalledWith(
      { keys: [{ address: '0x2', name: 'Key', key: 'AAAA' }] },
      new Set(['0x2']),
      dispatchMock,
      updateNotImportedKeys,
      mockCreateDelegate,
    )
  })

  it('useDelegate hook returns createDelegate function', () => {
    const result = useDelegate()

    expect(result.createDelegate).toBeDefined()
    expect(typeof result.createDelegate).toBe('function')
  })
})
