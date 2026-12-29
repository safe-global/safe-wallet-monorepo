import type { Meta, StoryObj } from '@storybook/react'
import { http, HttpResponse } from 'msw'
import { mswLoader } from 'msw-storybook-addon'
import AuthenticatedSupportChat from './AuthenticatedSupportChat'

import { GATEWAY_URL } from '@/config/gateway'
import { createMockStory } from '@/stories/mocks/createMockStory'

const setup = createMockStory({})
const meta = {
  title: 'Features/SupportChat/AuthenticatedSupportChat',
  component: AuthenticatedSupportChat,
  loaders: [mswLoader],
  decorators: [setup.decorator],
  parameters: setup.parameters,
  args: { chatUrl: 'https://support-iframe.test/chat', open: true, onClose: () => undefined },
} satisfies Meta<typeof AuthenticatedSupportChat>
export default meta
type Story = StoryObj<typeof meta>

export const Unavailable: Story = {
  args: { identityKey: 'test-user' },
  parameters: {
    msw: { handlers: [http.post(`${GATEWAY_URL}/v1/support/session`, () => new HttpResponse(null, { status: 404 }))] },
  },
}
export const SignedOut: Story = {}
