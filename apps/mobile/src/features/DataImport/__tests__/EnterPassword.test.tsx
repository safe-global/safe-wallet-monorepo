import { act, fireEvent, render } from '@/src/tests/test-utils'
import { EnterPassword } from '../EnterPassword.container'
import { useDataImportContext } from '../context/DataImportProvider'
import { useRouter } from 'expo-router'

vi.mock('../context/DataImportProvider', () => ({
  useDataImportContext: vi.fn(),
}))

vi.mock('expo-router', () => ({
  useRouter: vi.fn(),
}))

describe('EnterPassword', () => {
  const pushMock = vi.fn()

  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(useRouter).mockReturnValue({ push: pushMock } as unknown as ReturnType<typeof useRouter>)
  })

  it('shows the selected file name', () => {
    vi.mocked(useDataImportContext).mockReturnValue({
      handlePasswordChange: vi.fn(),
      handleImport: vi.fn(),
      password: '',
      isLoading: false,
      fileName: 'export.json',
    } as unknown as ReturnType<typeof useDataImportContext>)

    const { getByTestId } = render(<EnterPassword />)

    expect(getByTestId('file-name').props.children).toContain('export.json')
  })

  it('navigates to error screen when import fails', async () => {
    const importMock = vi.fn().mockResolvedValue(null)
    vi.mocked(useDataImportContext).mockReturnValue({
      handlePasswordChange: vi.fn(),
      handleImport: importMock,
      password: 'pw',
      isLoading: false,
      fileName: 'export.json',
    } as unknown as ReturnType<typeof useDataImportContext>)

    const { getByTestId } = render(<EnterPassword />)

    await act(async () => {
      fireEvent.press(getByTestId('decrypt-button'))
    })

    expect(importMock).toHaveBeenCalled()
    expect(pushMock).toHaveBeenCalledWith('/import-data/import-error')
  })
})
