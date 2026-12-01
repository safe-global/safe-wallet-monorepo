import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { FacetOptionList, type FacetOption } from './index'

const options: FacetOption[] = [
  { value: 'safe', label: 'Workspace account', count: 3 },
  { value: 'signer', label: 'Signer', count: 5 },
  { value: 'external', label: 'External', count: 12 },
]

describe('FacetOptionList', () => {
  it('lists the options with their counts when opened', async () => {
    render(<FacetOptionList label="Role" options={options} value={[]} onChange={jest.fn()} />)

    expect(screen.getByRole('option', { name: /Workspace account/ })).toHaveTextContent('3')
    expect(screen.getByRole('option', { name: /Signer/ })).toHaveTextContent('5')
    expect(screen.getByRole('option', { name: /External/ })).toHaveTextContent('12')
  })

  it('toggles an option', async () => {
    const onChange = jest.fn()
    render(<FacetOptionList label="Role" options={options} value={['safe']} onChange={onChange} />)

    expect(screen.getByRole('option', { name: /Workspace account/ })).toHaveAttribute('aria-selected', 'true')

    await userEvent.click(screen.getByRole('option', { name: /Signer/ }))
    expect(onChange).toHaveBeenCalledWith(['safe', 'signer'])
    expect(screen.getByRole('listbox', { name: 'Role' })).toBeInTheDocument()

    await userEvent.click(screen.getByRole('option', { name: /Workspace account/ }))
    expect(onChange).toHaveBeenCalledWith([])
  })

  it('filters the options by the search text', async () => {
    render(<FacetOptionList label="Role" options={options} value={[]} onChange={jest.fn()} searchable />)

    await userEvent.type(screen.getByRole('searchbox'), 'sign')

    expect(screen.getByRole('option', { name: /Signer/ })).toBeInTheDocument()
    expect(screen.queryByRole('option', { name: /External/ })).not.toBeInTheDocument()
  })

  it('offers to create an unknown value when onCreate is provided', async () => {
    const onCreate = jest.fn()
    render(
      <FacetOptionList label="Role" options={options} value={[]} onChange={jest.fn()} searchable onCreate={onCreate} />,
    )

    await userEvent.type(screen.getByRole('searchbox'), 'Vendor')
    await userEvent.click(screen.getByRole('option', { name: /Create/ }))

    expect(onCreate).toHaveBeenCalledWith('Vendor')
  })

  it('previews the Create row with renderCreateLabel', async () => {
    render(
      <FacetOptionList
        label="Role"
        options={options}
        value={[]}
        onChange={jest.fn()}
        searchable
        onCreate={jest.fn()}
        renderCreateLabel={(text) => <span data-testid="create-preview">{text}</span>}
      />,
    )

    await userEvent.type(screen.getByRole('searchbox'), 'Signatory')

    expect(screen.getByRole('option', { name: /Create/ })).toBeInTheDocument()
    expect(screen.getByTestId('create-preview')).toHaveTextContent('Signatory')
  })

  it('lists the Create row after the options the search matched', async () => {
    render(
      <FacetOptionList
        label="Role"
        options={options}
        value={[]}
        onChange={jest.fn()}
        searchable
        onCreate={jest.fn()}
      />,
    )

    await userEvent.type(screen.getByRole('searchbox'), 'Sign')

    const rows = screen.getAllByRole('option')
    expect(rows.map((row) => row.textContent)).toEqual([
      expect.stringContaining('Signer'),
      expect.stringContaining('Create'),
    ])
  })

  it('creates on Enter and clears the search once created', async () => {
    const onCreate = jest.fn().mockResolvedValue(true)
    render(
      <FacetOptionList label="Role" options={options} value={[]} onChange={jest.fn()} searchable onCreate={onCreate} />,
    )

    await userEvent.type(screen.getByRole('searchbox'), 'Vendor{Enter}')

    expect(onCreate).toHaveBeenCalledWith('Vendor')
    await waitFor(() => expect(screen.getByRole('searchbox')).toHaveValue(''))
  })

  it('keeps the search text when the create is refused', async () => {
    const onCreate = jest.fn().mockResolvedValue(false)
    render(
      <FacetOptionList label="Role" options={options} value={[]} onChange={jest.fn()} searchable onCreate={onCreate} />,
    )

    await userEvent.type(screen.getByRole('searchbox'), 'Vendor')
    await userEvent.click(screen.getByRole('option', { name: /Create/ }))

    await waitFor(() => expect(onCreate).toHaveBeenCalled())
    expect(screen.getByRole('searchbox')).toHaveValue('Vendor')
  })

  it('does not offer to create a value that already exists, ignoring case', async () => {
    render(
      <FacetOptionList
        label="Role"
        options={options}
        value={[]}
        onChange={jest.fn()}
        searchable
        onCreate={jest.fn()}
      />,
    )

    await userEvent.type(screen.getByRole('searchbox'), 'signer')

    expect(screen.queryByRole('option', { name: /Create/ })).not.toBeInTheDocument()
  })

  it('renames an option on Enter with the trimmed text and closes the editor', async () => {
    const onRenameOption = jest.fn().mockResolvedValue(undefined)
    render(
      <FacetOptionList
        label="Role"
        options={options}
        value={[]}
        onChange={jest.fn()}
        onRenameOption={onRenameOption}
      />,
    )

    await userEvent.click(screen.getByRole('button', { name: 'Rename Signer' }))
    const input = screen.getByTestId('facet-option-rename-input')
    expect(input).toHaveValue('Signer')

    await userEvent.clear(input)
    await userEvent.type(input, '  Co-signer  {Enter}')

    expect(onRenameOption).toHaveBeenCalledWith('signer', 'Co-signer')
    await waitFor(() => expect(screen.queryByTestId('facet-option-rename-input')).not.toBeInTheDocument())
  })

  it('keeps the editor open and shows the error when the rename is rejected', async () => {
    const onRenameOption = jest.fn().mockResolvedValue('Tags cannot be empty')
    render(
      <FacetOptionList
        label="Role"
        options={options}
        value={[]}
        onChange={jest.fn()}
        onRenameOption={onRenameOption}
      />,
    )

    await userEvent.click(screen.getByRole('button', { name: 'Rename Signer' }))
    await userEvent.clear(screen.getByTestId('facet-option-rename-input'))
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Tags cannot be empty')
    expect(screen.getByTestId('facet-option-rename-input')).toBeInTheDocument()
  })

  it('cancels the rename on Escape without calling the handler', async () => {
    const onRenameOption = jest.fn()
    render(
      <FacetOptionList
        label="Role"
        options={options}
        value={[]}
        onChange={jest.fn()}
        onRenameOption={onRenameOption}
      />,
    )

    await userEvent.click(screen.getByRole('button', { name: 'Rename Signer' }))
    await userEvent.type(screen.getByTestId('facet-option-rename-input'), ' 2{Escape}')

    expect(onRenameOption).not.toHaveBeenCalled()
    expect(screen.queryByTestId('facet-option-rename-input')).not.toBeInTheDocument()
    expect(screen.getByRole('option', { name: /Signer/ })).toBeInTheDocument()
  })

  it('asks for confirmation before deleting an option', async () => {
    const onDeleteOption = jest.fn()
    render(
      <FacetOptionList
        label="Role"
        options={options}
        value={[]}
        onChange={jest.fn()}
        onDeleteOption={onDeleteOption}
        deleteConfirmation={(option) => `Remove ${option.value} from ${option.count} contacts?`}
      />,
    )

    await userEvent.click(screen.getByRole('button', { name: 'Delete External' }))
    expect(screen.getByText('Remove external from 12 contacts?')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onDeleteOption).not.toHaveBeenCalled()
    expect(screen.queryByTestId('facet-option-confirm-delete')).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Delete External' }))
    await userEvent.click(screen.getByTestId('facet-option-confirm-delete'))

    expect(onDeleteOption).toHaveBeenCalledWith('external')
    await waitFor(() => expect(screen.queryByTestId('facet-option-confirm-delete')).not.toBeInTheDocument())
  })

  it('shows no rename or delete actions without handlers', async () => {
    render(<FacetOptionList label="Role" options={options} value={[]} onChange={jest.fn()} />)

    expect(screen.queryByRole('button', { name: /^Rename/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Delete/ })).not.toBeInTheDocument()
  })
})
