import { render, screen } from '@testing-library/react'
import { Popover, PopoverContent } from './popover'

it('keeps the default surface and spacing when callers omit both props', () => {
  render(
    <Popover defaultOpen>
      <PopoverContent>Details</PopoverContent>
    </Popover>,
  )

  expect(screen.getByRole('dialog')).toHaveClass('bg-popover', 'rounded-lg', 'ring-1', 'shadow-lg', 'gap-4', 'p-4')
})

it('replaces default padding and gap without forwarding styling props to the popup', () => {
  render(
    <Popover defaultOpen>
      <PopoverContent variant="panel" spacing="flush">
        Details
      </PopoverContent>
    </Popover>,
  )

  const popup = screen.getByRole('dialog')
  expect(popup).toHaveClass('rounded-3xl', 'p-0', 'gap-0')
  expect(popup).not.toHaveClass('p-4')
  expect(popup).not.toHaveClass('gap-4')
  expect(popup).not.toHaveAttribute('variant')
  expect(popup).not.toHaveAttribute('spacing')
})
