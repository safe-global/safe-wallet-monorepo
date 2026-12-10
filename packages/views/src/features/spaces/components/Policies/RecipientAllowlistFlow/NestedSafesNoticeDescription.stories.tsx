import type { Meta, StoryObj } from '@storybook/react'
import NestedSafesNoticeDescription from './NestedSafesNoticeDescription'

const meta = {
  title: 'Features/Spaces/Policies/RecipientAllowlistFlow/NestedSafesNoticeDescription',
  component: NestedSafesNoticeDescription,
  parameters: { layout: 'padded' },
  decorators: [
    (Story) => (
      <div className="w-[480px] text-sm text-muted-foreground">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof NestedSafesNoticeDescription>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
