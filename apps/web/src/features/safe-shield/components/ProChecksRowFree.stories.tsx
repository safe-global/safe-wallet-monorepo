import type { Meta, StoryObj } from '@storybook/react'
import { linkTo } from '@storybook/addon-links'
import { createMockStory } from '@/stories/mocks/createMockStory'
import { ProChecksRow } from './ProChecksRow'

// Prototype: the Upgrade link goes to the Workspaces sign-in.
const goToSignIn = linkTo('Pages/Onboarding/SpacesList', 'Signed out')

const setup = createMockStory({ scenario: 'efSafe', wallet: 'owner', layout: 'paper' })

const meta = {
  title: 'Prototypes/Safe Shield Pro checks for a free Safe',
  component: ProChecksRow,
  args: { hasProFeatures: false },
  parameters: setup.parameters,
  decorators: [
    (Story) => (
      <div
        className="w-[360px] rounded-md bg-muted"
        onClickCapture={(event) => {
          if (!(event.target instanceof Element) || !event.target.closest('a')) return
          event.preventDefault()
          goToSignIn()
        }}
      >
        <Story />
      </div>
    ),
    setup.decorator,
  ],
} satisfies Meta<typeof ProChecksRow>

export default meta
type Story = StoryObj<typeof meta>

export const FreeSafe: Story = {}
