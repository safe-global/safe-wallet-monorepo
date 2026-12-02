import { useMemo } from 'react'
import type { Meta, StoryObj } from '@storybook/react'
import { mswLoader } from 'msw-storybook-addon'
import { getAddress } from 'ethers'
import { ArrowRight } from 'lucide-react'
import TableCard from '@safe-global/views/components/common/TableCard'
import { highlightSafePro } from '@safe-global/views/components/common/ProHighlight'
import { Button } from '@safe-global/views/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@safe-global/views/components/ui/tabs'
import { Typography } from '@safe-global/views/components/ui/typography'
import useAllAddressBooks from '@/hooks/useAllAddressBooks'
import useChains from '@/hooks/useChains'
import { createMockStory } from '@/stories/mocks/createMockStory'
import ProChip from '@/public/images/safe-pro/pro-chip.svg'
import LocalContacts from './LocalContacts'
import { toLocalContacts } from './utils'

const HINT = 'Share contacts with your team. Get a shared address book with Pro.'

// A mix of one, two, four and eight networks per contact, to test the Networks column.
const SAMPLE_CONTACTS: { name: string; address: string; chainIds: string[] }[] = [
  { name: 'Design agency', address: '0x1111111111111111111111111111111111111111', chainIds: ['1'] },
  { name: 'Payroll', address: '0x2222222222222222222222222222222222222222', chainIds: ['1', '8453'] },
  {
    name: 'Exchange deposit',
    address: '0x3333333333333333333333333333333333333333',
    chainIds: ['1', '10', '137', '42161'],
  },
  {
    name: 'Treasury multisig',
    address: '0x4444444444444444444444444444444444444444',
    chainIds: ['1', '10', '56', '100', '137', '8453', '42161', '43114'],
  },
]

const CONTACTS = SAMPLE_CONTACTS.reduce<Record<string, Record<string, string>>>((books, contact) => {
  for (const chainId of contact.chainIds) {
    books[chainId] = { ...books[chainId], [getAddress(contact.address)]: contact.name }
  }
  return books
}, {})

/** Same button as the Pro hint in the transaction history. */
const UpgradeButton = () => (
  <Button variant="outline" size="xs" className="shrink-0">
    Upgrade to
    <span className="block h-4 w-6" aria-label="Safe Pro">
      <ProChip className="size-full" />
    </span>
  </Button>
)

type Placement = 'tab' | 'title' | 'footer' | 'strip'

// Prototype: the shared address book is the Pro part, so it gets the same strip as the transaction history.
const ProStrip = () => (
  <div className="flex items-center justify-between gap-3 rounded-lg border border-[var(--color-border-light)] bg-[var(--color-background-paper)] px-4 py-3">
    <Typography variant="paragraph-small">{HINT}</Typography>
    <UpgradeButton />
  </div>
)

const SmallProChip = () => (
  <span className="block h-4 w-6 shrink-0" aria-label="Safe Pro">
    <ProChip className="size-full" />
  </span>
)

/** What a free Safe sees when it opens the Shared tab. */
const SharedTabUpsell = () => (
  <TableCard>
    <div className="flex flex-col items-center gap-4 px-6 py-12 text-center">
      <div className="flex flex-col gap-1">
        <Typography variant="paragraph-bold">{highlightSafePro('Shared address book requires Safe Pro')}</Typography>
        <Typography variant="paragraph-small" color="muted">
          {HINT}
        </Typography>
      </div>
      {/* Banner style at the standard size: dedicated upsell spaces get the main CTA. */}
      <Button>
        Try for free
        <ArrowRight data-icon="inline-end" className="text-green-400" />
      </Button>
    </div>
  </TableCard>
)

/** The Workspace address book v2 layout for a free Safe: local contacts only, nothing shared. */
const SafeAddressBookPage = ({ placement }: { placement: Placement }) => {
  const localBooks = useAllAddressBooks()
  const { configs } = useChains()
  const contacts = useMemo(() => toLocalContacts(localBooks, [], configs), [localBooks, configs])

  const localContacts = (
    <LocalContacts
      contacts={contacts}
      isWorkspaceSettled={false}
      pendingRequests={[]}
      isRequestsSettled={false}
      isAdmin={false}
      isInvited={false}
    />
  )

  return (
    <main>
      <div className="flex flex-col gap-6">
        <div className="flex items-end justify-between gap-4">
          <Typography variant="h2" className="font-bold leading-[1] tracking-tight">
            Address book
          </Typography>
          {placement === 'title' && (
            <Button variant="ghost" size="sm" className="shrink-0 text-muted-foreground">
              Share with your team
              <SmallProChip />
            </Button>
          )}
        </div>

        {placement === 'strip' && <ProStrip />}

        {placement === 'tab' ? (
          <Tabs defaultValue="mine">
            <div className="mb-2.5 pb-1.5">
              <TabsList variant="underline">
                <TabsTrigger value="mine" className="cursor-pointer">
                  My contacts ({contacts.length})
                </TabsTrigger>
                <TabsTrigger value="shared" className="cursor-pointer">
                  <span className="flex items-center gap-1.5">
                    Shared contacts
                    <SmallProChip />
                  </span>
                </TabsTrigger>
              </TabsList>
            </div>
            <TabsContent value="mine">{localContacts}</TabsContent>
            <TabsContent value="shared">
              <SharedTabUpsell />
            </TabsContent>
          </Tabs>
        ) : (
          localContacts
        )}

        {placement === 'footer' && (
          <div className="flex items-center justify-center gap-2">
            <Typography variant="paragraph-small" color="muted">
              {HINT}
            </Typography>
            <Button variant="ghost" size="xs">
              Upgrade to
              <SmallProChip />
            </Button>
          </div>
        )}
      </div>
    </main>
  )
}

const pageStory = (addressBook: object) => {
  const setup = createMockStory({
    scenario: 'efSafe',
    wallet: 'owner',
    layout: 'fullPage',
    pathname: '/address-book',
    store: { addressBook },
  })
  return { parameters: setup.parameters, decorators: [setup.decorator] }
}

const meta = {
  title: 'Prototypes/Address book with Pro hint',
  component: SafeAddressBookPage,
  loaders: [mswLoader],
  args: { placement: 'tab' },
  argTypes: { placement: { control: 'inline-radio', options: ['tab', 'title', 'footer', 'strip'] } },
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof SafeAddressBookPage>

export default meta
type Story = StoryObj<typeof meta>

export const SharedTab: Story = { name: 'A · Shared tab', args: { placement: 'tab' }, ...pageStory(CONTACTS) }
export const NextToTitle: Story = {
  name: 'B · Next to the title',
  args: { placement: 'title' },
  ...pageStory(CONTACTS),
}
export const UnderTable: Story = { name: 'C · Under the table', args: { placement: 'footer' }, ...pageStory(CONTACTS) }
export const FullStrip: Story = {
  name: 'D · Full strip (before)',
  args: { placement: 'strip' },
  ...pageStory(CONTACTS),
}
export const Empty: Story = { name: 'No contacts yet, shared tab', args: { placement: 'tab' }, ...pageStory({}) }
