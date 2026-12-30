import { act, fireEvent, render } from '@/src/tests/test-utils'
import { FileSelection } from '../FileSelection.container'
import { useDataImportContext } from '../context/DataImportProvider'
import { useRouter } from 'expo-router'

vi.mock('../context/DataImportProvider', () => ({
  useDataImportContext: vi.fn(),
}))

vi.mock('expo-router', () => ({
  useRouter: vi.fn(),
}))

describe('FileSelection', () => {
  const pushMock = vi.fn()

  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(useRouter).mockReturnValue({ push: pushMock } as unknown as ReturnType<typeof useRouter>)
  })

  it('navigates when a file is selected', async () => {
    vi.mocked(useDataImportContext).mockReturnValue({
      pickFile: vi.fn().mockResolvedValue(true),
    } as unknown as ReturnType<typeof useDataImportContext>)

    const { getByTestId } = render(<FileSelection />)

    await act(async () => {
      fireEvent.press(getByTestId('select-file-to-import-button'))
    })

    expect(pushMock).toHaveBeenCalledWith('/import-data/enter-password')
  })

  it('does not navigate when no file is selected', async () => {
    vi.mocked(useDataImportContext).mockReturnValue({
      pickFile: vi.fn().mockResolvedValue(false),
    } as unknown as ReturnType<typeof useDataImportContext>)

    const { getByTestId } = render(<FileSelection />)

    await act(async () => {
      fireEvent.press(getByTestId('select-file-to-import-button'))
    })

    expect(pushMock).not.toHaveBeenCalled()
  })
})
