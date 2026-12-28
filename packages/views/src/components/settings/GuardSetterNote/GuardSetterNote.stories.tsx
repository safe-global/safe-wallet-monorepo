import type { Meta, StoryObj } from '@storybook/react'
import { fn } from 'storybook/test'
import { RouterDecorator } from '@/stories/routerDecorator'
import GuardSetterNote from './index'

const meta = {
  title: 'Components/Settings/GuardSetterNote',
  component: GuardSetterNote,
  decorators: [
    (Story) => (
      <RouterDecorator>
        <Story />
      </RouterDecorator>
    ),
  ],
  args: { onRetry: fn() },
} satisfies Meta<typeof GuardSetterNote>

export default meta
type Story = StoryObj<typeof meta>

export const Refused: Story = {
  args: { status: 'refused' },
}

export const RefusedInWorkspace: Story = {
  args: { status: 'refused', policiesHref: { pathname: '/spaces/policies', query: { spaceId: '1' } } },
}

export const Checking: Story = {
  args: { status: 'checking' },
}

/** Shows the error on purpose: the state after the policy guard could not be asked. */
export const Failed: Story = {
  args: { status: 'failed' },
}
