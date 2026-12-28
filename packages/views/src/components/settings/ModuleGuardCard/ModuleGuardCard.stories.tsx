import type { Meta, StoryObj } from '@storybook/react'
import { fn } from 'storybook/test'
import { Button } from '@safe-global/views/components/ui/button'
import EthHashInfo from '@/components/common/EthHashInfo'
import DeleteIcon from '@/public/images/common/delete.svg'
import { RouterDecorator } from '@/stories/routerDecorator'
import { withMockProvider } from '@/storybook/decorators'
import GuardSetterNote from '@safe-global/views/components/settings/GuardSetterNote'
import ModuleGuardCard from './index'

const meta = {
  title: 'Components/Settings/ModuleGuardCard',
  component: ModuleGuardCard,
  decorators: [
    (Story) => (
      <RouterDecorator>
        <Story />
      </RouterDecorator>
    ),
    withMockProvider(),
  ],
  args: { isLoading: false, hasError: false, onRetry: fn() },
} satisfies Meta<typeof ModuleGuardCard>

export default meta
type Story = StoryObj<typeof meta>

const renderModuleGuard = ({ canRemove }: { canRemove: boolean }) => (
  <>
    <EthHashInfo shortAddress={false} address="0xd9Db270c1B5E3Bd161E8c8503c55cEABeE709552" showCopyButton hasExplorer />
    <Button variant="ghost" size="icon-sm" title="Remove module guard" disabled={!canRemove}>
      <DeleteIcon className="size-4 text-destructive" />
    </Button>
  </>
)

export const WithModuleGuard: Story = {
  args: { children: renderModuleGuard({ canRemove: true }) },
}

export const RemovalRefused: Story = {
  args: {
    children: renderModuleGuard({ canRemove: false }),
    note: <GuardSetterNote status="refused" onRetry={fn()} />,
  },
}

export const NoModuleGuard: Story = {}

/** Shows the placeholder on purpose: the state while the module guard is read. */
export const Loading: Story = {
  args: { isLoading: true },
}

/** Shows the error on purpose: the state after the read of the module guard failed. */
export const LoadError: Story = {
  args: { hasError: true },
}
