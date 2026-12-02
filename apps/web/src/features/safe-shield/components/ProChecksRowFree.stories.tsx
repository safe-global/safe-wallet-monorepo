import type { Meta, StoryObj } from '@storybook/react'
import { createMockStory } from '@/stories/mocks/createMockStory'
import { ProChecksRow } from './ProChecksRow'

const setup = createMockStory({ scenario: 'efSafe', wallet: 'owner', layout: 'paper' })

const meta = {
  title: 'Prototypes/Safe Shield Pro checks for a free Safe',
  component: ProChecksRow,
  args: { hasProFeatures: false },
  parameters: setup.parameters,
  decorators: [
    (Story) => (
      <div className="w-[360px] rounded-md bg-muted">
        <Story />
      </div>
    ),
    setup.decorator,
  ],
} satisfies Meta<typeof ProChecksRow>

export default meta
type Story = StoryObj<typeof meta>

export const FreeSafe: Story = {}
