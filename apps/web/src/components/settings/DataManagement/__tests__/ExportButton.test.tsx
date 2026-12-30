import { renderWithUserEvent, screen } from '@/tests/test-utils'
import DataManagement from '..'

describe('DataManagement export button', () => {
  afterEach(() => vi.restoreAllMocks())

  it('downloads the dated export file when it is clicked', async () => {
    window.URL.createObjectURL = vi.fn<(...args: [Blob]) => string>(() => 'blob:export')
    const downloads: string[] = []
    vi.spyOn(HTMLAnchorElement.prototype, 'dispatchEvent').mockImplementation(function (this: HTMLAnchorElement) {
      downloads.push(this.download)
      return true
    })
    const { user } = renderWithUserEvent(<DataManagement />)

    await user.click(screen.getByRole('button', { name: 'Export data' }))

    expect(downloads).toEqual([`safe-${new Date().toISOString().slice(0, 10)}.json`])
  })
})
