import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import type { Meta, StoryObj } from '@storybook/react'
import { linkTo } from '@storybook/addon-links'
import { mswLoader } from 'msw-storybook-addon'
import { List, ListItem } from '@safe-global/views/components/ui/list'
import { Typography } from '@safe-global/views/components/ui/typography'
import { Check } from 'lucide-react'
import Spaces from '@/pages/welcome/spaces'
import { createMockStory } from '@/stories/mocks/createMockStory'
import { spacesHandlers } from '@/stories/mocks/handlers'

// Prototype: the Workspaces sign-in. Opened from an upsell by someone who never signed in here, it carries the Safe Pro story; otherwise it is the plain card. No banner in either.
const PRO_BENEFITS = [
  'Manage multiple Safe accounts in one place',
  'Coordinate transactions as a team',
  'Monitor security across your Safe accounts',
  'Keep shared records of your operations',
]

const ProContext = () => (
  <div className="flex flex-col gap-5">
    <Typography variant="paragraph-small-bold">14-day free trial, no card needed.</Typography>
    <List className="gap-3">
      {PRO_BENEFITS.map((benefit) => (
        <ListItem key={benefit} size="sm" className="items-start py-0">
          <span
            aria-hidden
            className="flex size-5 shrink-0 items-center justify-center rounded-full bg-foreground/[0.06]"
          >
            <Check className="size-3 text-foreground" strokeWidth={2} />
          </span>
          <Typography variant="paragraph-small">{benefit}</Typography>
        </ListItem>
      ))}
    </List>
  </div>
)

const SIGN_IN_TITLE = 'Sign in to your Workspace'

const findSignInTitle = () =>
  [...document.querySelectorAll<HTMLElement>('h3')].find((h) => h.textContent === SIGN_IN_TITLE) ?? null

const hideSignInBanner = (column: HTMLElement) => {
  const banner = column.firstElementChild as HTMLElement | null
  if (banner && !banner.classList.contains('relative')) banner.style.display = 'none'
}

// One card: the pitch on the muted left half, the unchanged sign-in on the white right half.
const restyleAsUpsellCard = (title: HTMLElement, row: HTMLElement) => {
  const card = title.closest<HTMLElement>('.bg-card')
  if (card) Object.assign(card.style, { boxShadow: 'none', background: 'transparent' })
  Object.assign(row.style, {
    width: 'fit-content',
    margin: '24px auto 40px',
    padding: '0',
    gap: '0',
    alignItems: 'stretch',
    overflow: 'hidden',
    background: 'var(--card)',
    borderRadius: '24px',
    boxShadow: '0 1px 2px rgba(0,0,0,0.04), 0 8px 24px rgba(0,0,0,0.06)',
  })
}

// The sign-in card is the live one, so the prototype restyles it in place instead of copying it.
const useSignInLayout = (fromUpsell: boolean) => {
  const [slot, setSlot] = useState<HTMLElement | null>(null)
  useEffect(() => {
    const el = document.createElement('div')
    el.className = 'flex w-116 shrink-0 items-start bg-muted px-10 pt-26 pb-10'
    const timer = setInterval(() => {
      const title = findSignInTitle()
      const column = title?.closest<HTMLElement>('.max-w-116')
      if (!title || !column?.parentElement) return
      hideSignInBanner(column)
      if (!fromUpsell) return
      restyleAsUpsellCard(title, column.parentElement)
      if (column.previousElementSibling !== el) {
        column.before(el)
        setSlot(el)
      }
    }, 200)
    return () => {
      clearInterval(timer)
      el.remove()
    }
  }, [fromUpsell])
  return slot
}

const SignInPage = ({ fromUpsell }: { fromUpsell: boolean }) => {
  const slot = useSignInLayout(fromUpsell)
  return (
    <div
      onClickCapture={(event) => {
        const button = event.target instanceof Element ? event.target.closest('button') : null
        if (!fromUpsell || !button || !/Connect wallet|Continue with/.test(button.textContent ?? '')) return
        event.preventDefault()
        event.stopPropagation()
        linkTo('Prototypes/Workspace setup after an upsell', 'Clickable')()
      }}
    >
      <Spaces />
      {slot && createPortal(<ProContext />, slot)}
    </div>
  )
}

const setup = createMockStory({
  scenario: 'efSafe',
  pathname: '/welcome/spaces',
  wallet: 'disconnected',
  authenticated: false,
  layout: 'fullPage',
  features: { safePro: true, oidcAuth: true, safeProAnnouncement: true },
  handlers: spacesHandlers(),
})

const meta = {
  title: 'Prototypes/Workspaces sign-in from an upsell',
  component: SignInPage,
  loaders: [mswLoader],
  parameters: { layout: 'fullscreen', ...setup.parameters },
  decorators: [setup.decorator],
} satisfies Meta<typeof SignInPage>

export default meta
type Story = StoryObj<typeof meta>

export const WithSafeProContext: Story = { name: 'From an upsell', args: { fromUpsell: true } }
export const OpenedDirectly: Story = { name: 'Opened directly or signed in before', args: { fromUpsell: false } }
