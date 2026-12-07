import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import type { Meta, StoryObj } from '@storybook/react'
import { linkTo } from '@storybook/addon-links'
import { mswLoader } from 'msw-storybook-addon'
import { Check } from 'lucide-react'
import { highlightSafePro } from '@safe-global/views/components/common/ProHighlight'
import { Typography } from '@safe-global/views/components/ui/typography'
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
  <div className="flex flex-col gap-6">
    <Typography variant="h2" className="font-bold tracking-tight">
      {highlightSafePro('Collaborate on your Safe accounts with Safe Pro.')}
    </Typography>
    <div className="flex flex-col gap-4">
      {PRO_BENEFITS.map((benefit) => (
        <div key={benefit} className="flex flex-row items-center gap-2">
          <div className="flex size-6 shrink-0 items-center justify-center rounded-full bg-[var(--color-background-light-hover)]">
            <Check className="size-4 text-badge-dot-success" strokeWidth={1.5} />
          </div>
          <Typography variant="paragraph-large" className="font-medium text-foreground">
            {benefit}
          </Typography>
        </div>
      ))}
    </div>
    <Typography color="muted">14 days of Business free. No card.</Typography>
  </div>
)

const SIGN_IN_TITLE = 'Sign in to your Workspace'
const UPSELL_TITLE = 'Sign in to start your free trial'

const findSignInTitle = () =>
  [...document.querySelectorAll<HTMLElement>('h3')].find(
    (h) => h.dataset.signInTitle !== undefined || h.textContent === SIGN_IN_TITLE,
  ) ?? null

// The sign-in card is the live one, so the prototype restyles it in place instead of copying it.
const useSignInLayout = (fromUpsell: boolean) => {
  const [slot, setSlot] = useState<HTMLElement | null>(null)
  useEffect(() => {
    const el = document.createElement('div')
    el.style.cssText = 'flex: 0 0 528px; padding: 40px 24px 40px 40px; display: flex; align-items: center'
    const timer = setInterval(() => {
      const title = findSignInTitle()
      const column = title?.closest<HTMLElement>('.max-w-116')
      if (!title || !column?.parentElement) return
      const banner = column.firstElementChild as HTMLElement | null
      if (banner && !banner.classList.contains('relative')) banner.style.display = 'none'
      if (!fromUpsell) return
      title.dataset.signInTitle = ''
      if (title.textContent !== UPSELL_TITLE) title.textContent = UPSELL_TITLE
      column.style.flex = '0 0 464px'
      const card = title.closest<HTMLElement>('.bg-card')
      if (card) Object.assign(card.style, { boxShadow: 'none', background: 'transparent' })
      // One white surface: the row becomes the card, the sign-in sits in its right half.
      Object.assign(column.parentElement.style, {
        width: 'fit-content',
        margin: '24px auto 40px',
        padding: '0',
        gap: '0',
        alignItems: 'stretch',
        background: 'var(--card)',
        borderRadius: '24px',
        boxShadow: '0 1px 2px rgba(0,0,0,0.04), 0 8px 24px rgba(0,0,0,0.06)',
      })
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
        linkTo('Prototypes/Safe Pro tab, one message at a time', 'No Workspace')()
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
