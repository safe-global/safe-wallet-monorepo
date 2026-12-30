import { act, renderHook } from '@/src/tests/test-utils'
import { useLegacyImport } from '../hooks/useLegacyImport'
import * as DocumentPicker from 'expo-document-picker'
import { File } from 'expo-file-system'
import {
  decodeLegacyData,
  LegacyDataPasswordError,
  LegacyDataFormatError,
  LegacyDataCorruptedError,
} from '@/src/utils/legacyData'

vi.mock('expo-document-picker')
vi.mock('expo-file-system', () => ({
  File: vi.fn(),
}))
vi.mock('@/src/utils/legacyData', () => ({
  decodeLegacyData: vi.fn(),
  LegacyDataPasswordError: class LegacyDataPasswordError extends Error {
    constructor() {
      super('Invalid password for legacy data')
      this.name = 'LegacyDataPasswordError'
    }
  },
  LegacyDataFormatError: class LegacyDataFormatError extends Error {
    constructor() {
      super('Invalid legacy data format')
      this.name = 'LegacyDataFormatError'
    }
  },
  LegacyDataCorruptedError: class LegacyDataCorruptedError extends Error {
    constructor() {
      super('Legacy data appears to be corrupted')
      this.name = 'LegacyDataCorruptedError'
    }
  },
}))

const mockFileText = vi.fn()

describe('useLegacyImport', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(File).mockImplementation(function () {
      return { text: mockFileText } as unknown as File
    })
  })

  it('imports a valid file', async () => {
    vi.mocked(DocumentPicker.getDocumentAsync).mockResolvedValue({
      canceled: false,
      assets: [{ uri: 'uri', name: 'file.json' }],
    } as unknown as DocumentPicker.DocumentPickerResult)

    const fileContent = JSON.stringify({ version: '1.0', data: { hello: 'world' } })
    mockFileText.mockResolvedValue(fileContent)
    vi.mocked(decodeLegacyData).mockReturnValue({
      version: '1.0',
      data: { hello: 'world' },
    })

    const { result } = renderHook(() => useLegacyImport())

    await act(async () => {
      await result.current.pickFile()
    })

    act(() => {
      result.current.handlePasswordChange('pw')
    })

    let data
    await act(async () => {
      data = await result.current.handleImport()
    })

    expect(data).toEqual({ version: '1.0', data: { hello: 'world' } })
    expect(result.current.importedData).toEqual({ version: '1.0', data: { hello: 'world' } })
    expect(result.current.error).toBeUndefined()
  })

  it('sets error on invalid JSON', async () => {
    vi.mocked(DocumentPicker.getDocumentAsync).mockResolvedValue({
      canceled: false,
      assets: [{ uri: 'uri', name: 'file.json' }],
    } as unknown as DocumentPicker.DocumentPickerResult)
    mockFileText.mockResolvedValue('not json')

    const { result } = renderHook(() => useLegacyImport())

    await act(async () => {
      await result.current.pickFile()
    })

    act(() => {
      result.current.handlePasswordChange('pw')
    })

    await act(async () => {
      await result.current.handleImport()
    })

    expect(result.current.error).toBe('Invalid file format. Please select a valid export file.')
  })

  it('sets error on wrong password', async () => {
    vi.mocked(DocumentPicker.getDocumentAsync).mockResolvedValue({
      canceled: false,
      assets: [{ uri: 'uri', name: 'file.json' }],
    } as unknown as DocumentPicker.DocumentPickerResult)
    mockFileText.mockResolvedValue('{}')
    vi.mocked(decodeLegacyData).mockImplementation(() => {
      throw new LegacyDataPasswordError()
    })

    const { result } = renderHook(() => useLegacyImport())

    await act(async () => {
      await result.current.pickFile()
    })

    act(() => {
      result.current.handlePasswordChange('pw')
    })

    await act(async () => {
      await result.current.handleImport()
    })

    expect(result.current.error).toBe('Incorrect password. Please try again.')
  })

  it('sets error on format error', async () => {
    vi.mocked(DocumentPicker.getDocumentAsync).mockResolvedValue({
      canceled: false,
      assets: [{ uri: 'uri', name: 'file.json' }],
    } as unknown as DocumentPicker.DocumentPickerResult)
    mockFileText.mockResolvedValue('{}')
    vi.mocked(decodeLegacyData).mockImplementation(() => {
      throw new LegacyDataFormatError()
    })

    const { result } = renderHook(() => useLegacyImport())

    await act(async () => {
      await result.current.pickFile()
    })

    act(() => {
      result.current.handlePasswordChange('pw')
    })

    await act(async () => {
      await result.current.handleImport()
    })

    expect(result.current.error).toBe('Invalid file format. Please select a valid export file.')
  })

  it('sets error on corrupted data error', async () => {
    vi.mocked(DocumentPicker.getDocumentAsync).mockResolvedValue({
      canceled: false,
      assets: [{ uri: 'uri', name: 'file.json' }],
    } as unknown as DocumentPicker.DocumentPickerResult)
    mockFileText.mockResolvedValue('{}')
    vi.mocked(decodeLegacyData).mockImplementation(() => {
      throw new LegacyDataCorruptedError()
    })

    const { result } = renderHook(() => useLegacyImport())

    await act(async () => {
      await result.current.pickFile()
    })

    act(() => {
      result.current.handlePasswordChange('pw')
    })

    await act(async () => {
      await result.current.handleImport()
    })

    expect(result.current.error).toBe('Invalid file format. Please select a valid export file.')
  })

  it('sets generic error for unknown errors', async () => {
    vi.mocked(DocumentPicker.getDocumentAsync).mockResolvedValue({
      canceled: false,
      assets: [{ uri: 'uri', name: 'file.json' }],
    } as unknown as DocumentPicker.DocumentPickerResult)
    mockFileText.mockResolvedValue('{}')
    vi.mocked(decodeLegacyData).mockImplementation(() => {
      throw new Error('Unknown error')
    })

    const { result } = renderHook(() => useLegacyImport())

    await act(async () => {
      await result.current.pickFile()
    })

    act(() => {
      result.current.handlePasswordChange('pw')
    })

    await act(async () => {
      await result.current.handleImport()
    })

    expect(result.current.error).toBe('Failed to import data. Please check your file and password.')
  })
})
