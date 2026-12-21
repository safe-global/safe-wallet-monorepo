import { useMemo } from 'react'
import type { Meta, StoryObj } from '@storybook/react'
import { mswLoader } from 'msw-storybook-addon'
import { getAddress } from 'ethers'
import { ArrowUpRight, LockKeyhole } from 'lucide-react'
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@safe-global/views/components/ui/hover-card'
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

// Prototype: every upsell opens the Workspaces sign-in in a new tab.
const SIGN_IN_URL = '/?path=/story/prototypes-workspaces-sign-in-from-an-upsell--with-safe-pro-context'

// Same grey PRO tag and hover card as the transaction flow prototypes
const ProPill = () => (
  <span className="inline-flex h-5 shrink-0 items-center rounded-[5px] bg-neutral-300 pl-1.5 text-[#1F2937] transition-colors group-hover/pro:bg-[color-mix(in_srgb,var(--color-static-text-brand)_50%,white)] group-data-[popup-open]/pro:bg-[color-mix(in_srgb,var(--color-static-text-brand)_50%,white)] [&_rect]:fill-transparent">
    <LockKeyhole className="size-3 text-muted-foreground" />
    <ProChip className="-ml-0.5 !h-5 !w-[30px]" />
  </span>
)

const SharedTabTrigger = () => (
  <HoverCard>
    <HoverCardTrigger delay={100} render={<TabsTrigger value="shared" className="group/pro cursor-pointer" />}>
      <span className="flex items-center gap-2">
        Shared contacts
        <ProPill />
      </span>
    </HoverCardTrigger>
    <HoverCardContent side="bottom" align="center" className="flex w-72 flex-col gap-3 rounded-2xl p-4">
      <div className="flex flex-col gap-1">
        <Typography variant="paragraph-small-bold">Share contacts with your whole team</Typography>
        <Typography variant="paragraph-small" color="muted">
          Start a 14-day Safe Pro trial. No card needed.
        </Typography>
      </div>
      <Button className="w-full" render={<a href={SIGN_IN_URL} target="_blank" rel="noopener noreferrer" />}>
        Try for free
        <ArrowUpRight data-icon="inline-end" className="text-green-400" />
      </Button>
    </HoverCardContent>
  </HoverCard>
)

/** What a free Safe sees when it opens the Shared tab. */
const SharedTabUpsell = () => (
  <TableCard>
    <div className="flex flex-col items-center gap-4 px-6 py-12 text-center">
      <Typography variant="paragraph-bold">
        {highlightSafePro('Sharing contacts with your team requires Safe Pro')}
      </Typography>
      {/* Banner style at the standard size: dedicated upsell spaces get the main CTA. */}
      <Button render={<a href={SIGN_IN_URL} target="_blank" rel="noopener noreferrer" />}>
        Try for free
        <ArrowUpRight data-icon="inline-end" className="text-green-400" />
      </Button>
    </div>
  </TableCard>
)

/** The Workspace address book v2 layout for a free Safe: local contacts only, nothing shared. */
const SafeAddressBookPage = () => {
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
        </div>

        <Tabs defaultValue="mine">
          <div className="mb-2.5 pb-1.5">
            <TabsList variant="underline">
              <TabsTrigger value="mine" className="cursor-pointer">
                My contacts ({contacts.length})
              </TabsTrigger>
              <SharedTabTrigger />
            </TabsList>
          </div>
          <TabsContent value="mine">{localContacts}</TabsContent>
          <TabsContent value="shared">
            <SharedTabUpsell />
          </TabsContent>
        </Tabs>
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
  title: 'Prototypes/Upgrade prompts/Address book',
  id: 'prototypes-address-book-with-pro-hint',
  component: SafeAddressBookPage,
  loaders: [mswLoader],
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof SafeAddressBookPage>

export default meta
type Story = StoryObj<typeof meta>

export const SharedTab: Story = { name: 'Shared tab', ...pageStory(CONTACTS) }
export const Empty: Story = { name: 'No contacts yet', ...pageStory({}) }
