import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import SpaceAssetsHeader from '../SpaceAssetsHeader'

const exportButton = () => screen.queryByRole('button', { name: /Export CSV/ })

describe('SpaceAssetsHeader', () => {
  it('shows only the title without an export action', () => {
    render(<SpaceAssetsHeader />)

    expect(screen.getByRole('heading', { name: 'Assets' })).toBeInTheDocument()
    expect(exportButton()).not.toBeInTheDocument()
  })

  it('exports on click', async () => {
    const onExport = jest.fn()
    render(<SpaceAssetsHeader onExport={onExport} />)

    await userEvent.click(exportButton()!)

    expect(onExport).toHaveBeenCalledTimes(1)
  })

  it('disables the button and shows a spinner while exporting', () => {
    render(<SpaceAssetsHeader onExport={jest.fn()} isExporting />)

    expect(exportButton()).toBeDisabled()
    expect(screen.getByRole('status', { name: 'Loading' })).toBeInTheDocument()
  })

  it('says the export failed next to the button', () => {
    render(<SpaceAssetsHeader onExport={jest.fn()} exportError />)

    expect(screen.getByRole('alert')).toHaveTextContent("Couldn't export. Try again.")
    expect(exportButton()).toBeEnabled()
  })

  it('hides the failure while the next export runs', () => {
    render(<SpaceAssetsHeader onExport={jest.fn()} exportError isExporting />)

    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})
