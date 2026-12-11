import type { Meta, StoryObj } from '@storybook/react'
import { fn } from 'storybook/test'
import SearchPicker from './SearchPicker'
import SelectableChip from './SelectableChip'
import ShortAddress from './ShortAddress'
import TokenRecipientsCard from './TokenRecipientsCard'
import { RECIPIENTS_SEARCH_PLACEHOLDER, RECIPIENTS_NOT_FOUND_TEXT, TOKENS_SEARCH_PLACEHOLDER } from './constants'

const icon = <span className="size-6 rounded-full bg-muted-foreground/20" aria-hidden />

const recipientChip = (name: string, address: string) => (
  <SelectableChip
    key={address}
    selected
    onToggle={fn()}
    aria-label={`Allow ${name}`}
    icon={icon}
    label={name}
    subline={<ShortAddress address={address} />}
  />
)

const search = (placeholder: string) => (
  <SearchPicker
    placeholder={placeholder}
    groups={[]}
    selected={[]}
    onToggle={fn()}
    query=""
    onQueryChange={fn()}
    emptyLabel={RECIPIENTS_NOT_FOUND_TEXT}
  />
)

const recipients = (
  <>
    <div className="flex flex-wrap gap-2">
      {recipientChip('Payroll', '0x8675B754342754A30A2AeF474D114d8460bca19b')}
      {recipientChip('Cold storage', '0x1F2504De05f5167650bE5B28c472601Be434b60A')}
    </div>
    {search(RECIPIENTS_SEARCH_PLACEHOLDER)}
  </>
)

const meta = {
  title: 'Features/Spaces/Policies/RecipientAllowlistFlow/TokenRecipientsCard',
  component: TokenRecipientsCard,
  parameters: { layout: 'padded' },
  decorators: [
    (Story) => (
      <div className="w-[545px]">
        <Story />
      </div>
    ),
  ],
  tags: ['autodocs'],
  args: {
    token: (
      <div className="flex">
        <SelectableChip selected onToggle={fn()} aria-label="Allow USDC" icon={icon} label="USDC" />
      </div>
    ),
    recipients,
  },
} satisfies Meta<typeof TokenRecipientsCard>

export default meta
type Story = StoryObj<typeof meta>

/** A token with two recipients, and the field that adds another at the bottom. */
export const Filled: Story = {}

/** A new card: the token search first, then the recipients. */
export const Empty: Story = {
  args: { token: search(TOKENS_SEARCH_PLACEHOLDER), recipients: search(RECIPIENTS_SEARCH_PLACEHOLDER) },
}

/** One of several cards: the corner button removes it. */
export const Removable: Story = { args: { onRemove: fn() } }
