import type { Meta, StoryObj } from '@storybook/react'
import { mswLoader } from 'msw-storybook-addon'
import { createMockStory } from '@/stories/mocks/createMockStory'
import type { RecoveryQueueItem } from '../../public/types'
import { RecoveryInProgressCard } from './RecoveryInProgressCard'
import { mockNow } from '@/stories/mocks/now'

const setup = createMockStory({
  scenario: 'efSafe',
  wallet: 'connected',
  shadcn: true,
})

const DAY_IN_SECONDS = 24 * 60 * 60
// Off the minute boundary, so the countdown shows the same minute for any render within 59 s of the clock start
const PENDING_VALID_FROM = mockNow() + 2 * DAY_IN_SECONDS * 1_000 + 59_000

const createRecoveryQueueItem = (validFrom: bigint, expiresAt: bigint | null): RecoveryQueueItem => {
  const queueItem = {
    address: '0xd54895B1121A2eE3f37b502F507631FA1331BED6',
    transactionHash: '0x6f465f9d996728a4c34e8fb0e767bb87f884f5901f26fa933f60a4d40b0bbe7d',
    timestamp: BigInt(mockNow()),
    validFrom,
    expiresAt,
    isMalicious: false,
    executor: '0x8b2f79E2A9e9C61c71E5EE9152dEA9A05b23e340',
    args: {
      queueNonce: BigInt(0),
      txHash: '0x6f465f9d996728a4c34e8fb0e767bb87f884f5901f26fa933f60a4d40b0bbe7d',
      to: '0xA77DE01e157f9f57C7c4A326eeE9C4874D0598b6',
      value: BigInt(0),
      operation: BigInt(0),
      data: '0x',
    },
  }

  return queueItem as unknown as RecoveryQueueItem
}

const meta = {
  title: 'Features/Recovery/RecoveryInProgressCard',
  component: RecoveryInProgressCard,
  loaders: [mswLoader],
  decorators: [setup.decorator],
  parameters: {
    layout: 'padded',
    ...setup.parameters,
  },
} satisfies Meta<typeof RecoveryInProgressCard>

export default meta

type Story = StoryObj<typeof meta>

export const InProgress: Story = {
  args: {
    orientation: 'vertical',
    onClose: () => {},
    recovery: createRecoveryQueueItem(BigInt(PENDING_VALID_FROM), null),
  },
}

export const Executable: Story = {
  args: {
    orientation: 'vertical',
    onClose: () => {},
    recovery: createRecoveryQueueItem(BigInt(mockNow() - DAY_IN_SECONDS * 1_000), null),
  },
}

export const Expired: Story = {
  args: {
    orientation: 'vertical',
    onClose: () => {},
    recovery: createRecoveryQueueItem(
      BigInt(mockNow() - 2 * DAY_IN_SECONDS * 1_000),
      BigInt(mockNow() - DAY_IN_SECONDS * 1_000),
    ),
  },
}

export const Horizontal: Story = {
  args: {
    orientation: 'horizontal',
    recovery: createRecoveryQueueItem(BigInt(PENDING_VALID_FROM), null),
  },
}
