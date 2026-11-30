import { createContext, useContext, useEffect, useMemo, useRef, useState, type MouseEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { renderToStaticMarkup } from 'react-dom/server'
import type { Decorator, Meta, StoryObj } from '@storybook/react'
import { mswLoader } from 'msw-storybook-addon'
import Home from '@/pages/home'
import { ArrowRight, ArrowUpRight, Check, Minus, Sparkles, X } from 'lucide-react'
import { Button } from '@safe-global/views/components/ui/button'
import { Dialog, DialogContent, DialogTitle } from '@safe-global/views/components/ui/dialog'
import { highlightSafePro } from '@safe-global/views/components/common/ProHighlight'
import { Link } from '@safe-global/views/components/ui/link'
import { Tabs, TabsList, TabsTrigger } from '@safe-global/views/components/ui/tabs'
import { Typography } from '@safe-global/views/components/ui/typography'
import { cn } from '@safe-global/views/utils/cn'
import { DEVELOPER_PORTAL_URL, SAFE_PRO_PRICING_URL } from '@/config/constants'
import { createMockStory } from '@/stories/mocks'
import { PlanLocation } from '@/services/analytics/mixpanel-events'
import ProChip from '@/public/images/safe-pro/pro-chip.svg'
import CompareFeaturesCard from '../Plans/CompareFeaturesCard'
import { PlanCatalog } from './prototype/devPlans/PlanCatalog'
import { InfoTip } from '../Plans/PlanStatusCard'
import SalesPromptCard from '../Plans/SalesPromptCard'
import { buildPlanTiers } from './prototype/devPlans/planTiers'
import { PAID_PLANS } from '../Plans/plans.storyData'

const SAFE_PRO_HREF = '/safe-pro'
const SAFE_PRO_ROW_ID = 'safe-pro-footer-item'
const HIDE_API_TAG = `[data-sidebar="footer"] li:has(> [data-testid="api-cta-collapsed"]) > div { display: none; }`
const SPARKLES_MARKUP = renderToStaticMarkup(<Sparkles size={16} />)
const PRO_CHIP_MARKUP = renderToStaticMarkup(
  <ProChip aria-label="Pro" style={{ width: 30, height: 20, flexShrink: 0 }} />,
)

// Prototype: the footer isn't config-driven, so the row is a copy of the real API row.
const insertSafeProRow = (isActive: boolean): boolean => {
  const apiButton = document.querySelector('[data-testid="api-cta-collapsed"]')
  const apiItem = apiButton?.closest('li')
  if (!apiButton || !apiItem) return false
  const existing = document.getElementById(SAFE_PRO_ROW_ID)
  if (existing?.nextElementSibling === apiItem) return true
  existing?.remove()

  const item = apiItem.cloneNode(true) as HTMLElement
  item.id = SAFE_PRO_ROW_ID
  const button = item.querySelector('[data-testid="api-cta-collapsed"]')
  if (!button) return false

  const link = document.createElement('a')
  for (const attr of Array.from(button.attributes)) link.setAttribute(attr.name, attr.value)
  link.removeAttribute('data-testid')
  link.removeAttribute('type')
  link.setAttribute('href', SAFE_PRO_HREF)
  link.setAttribute('aria-label', 'Safe Pro')
  if (isActive) link.setAttribute('data-active', '')
  else link.removeAttribute('data-active')
  link.append(...Array.from(button.childNodes))
  button.replaceWith(link)

  // The tag sits inside the link, so the hover covers the whole row like API's.
  const badge = Array.from(item.querySelectorAll('span')).find((el) => el.textContent?.trim() === 'New')
  const status = badge?.parentElement
  if (badge) {
    badge.classList.add('ml-auto', 'shrink-0')
    link.append(badge)
  }
  status?.remove()

  const icon = document.createElement('span')
  icon.className = 'flex shrink-0'
  icon.innerHTML = SPARKLES_MARKUP
  item.querySelector('img')?.replaceWith(icon)
  const label = item.querySelector('span.truncate')
  if (label) {
    label.className = 'flex min-w-0 flex-1 items-center gap-2 group-data-[collapsible=icon]:hidden'
    label.innerHTML = `Safe${PRO_CHIP_MARKUP}`
  }

  apiItem.before(item)
  return true
}

const removeSafeProRow = () => {
  document.getElementById(SAFE_PRO_ROW_ID)?.remove()
}

const WithSafeProRow = ({ isActive, children }: { isActive: boolean; children: ReactNode }) => {
  useEffect(() => {
    // The sidebar redraws while the story loads, so the row is put back whenever it drops out.
    const observer = new MutationObserver(() => insertSafeProRow(isActive))
    const style = document.createElement('style')
    style.textContent = HIDE_API_TAG
    document.head.append(style)
    insertSafeProRow(isActive)
    observer.observe(document.body, { childList: true, subtree: true })
    return () => {
      observer.disconnect()
      style.remove()
      removeSafeProRow()
    }
  }, [isActive])
  return <>{children}</>
}

const AUTOPLAY_MS = 7000
const BRAND_GLOW = {
  backgroundImage:
    'radial-gradient(ellipse 86% 110% at 96% 6%, color-mix(in srgb, var(--color-static-text-brand) 18%, transparent) 0%, transparent 100%)',
}

type Slide = { id: string; badge: ReactNode; title: ReactNode; description?: string; cta: ReactNode; glow?: boolean }

/** Opens the free-trial window as it is on dev, instead of leaving the app. */
const OpenTryProContext = createContext<() => void>(() => {})

const ProLearnMore = () => (
  <Button size="xs" onClick={useContext(OpenTryProContext)}>
    Learn more
    <ArrowUpRight data-icon="inline-end" className="text-green-400" />
  </Button>
)

// Prototype: mirrors ClaimTrialModal and TrialPlanParts on dev, which aren't in this production copy yet.
const TRIAL_DAYS = 14
const TRIAL_FEATURES: { label: string | Record<'Starter' | 'Business', string>; isBusinessOnly?: boolean }[] = [
  { label: { Starter: '10 sponsored txs/month', Business: '50 sponsored txs/month' } },
  { label: 'Unlimited members' },
  { label: 'Recipient checks' },
  { label: 'Transaction simulation' },
  { label: 'Shared address book' },
  { label: 'Activity log and 2FA' },
  { label: 'Policies', isBusinessOnly: true },
  { label: 'Proposers', isBusinessOnly: true },
  { label: 'Priority support', isBusinessOnly: true },
  { label: 'Guided onboarding', isBusinessOnly: true },
]
const TRIAL_END_TOOLTIP =
  "Your paid subscription only starts once you add a payment method. If you don't add one or choose another plan before your free access ends, your Workspace will be locked. Its data is kept for 90 days and your Safe accounts remain available in My accounts."

type TrialSize = { seats: number; planName: string; subtitle?: string; monthlyPrice: number | null; currency: string }

const trialSizes = (): TrialSize[] =>
  tiers
    .filter((tier) => tier.billingCycle === 'month' && (tier.name === 'Starter' || tier.name === 'Business'))
    .flatMap((tier) =>
      tier.options.flatMap((option) =>
        typeof option.seats === 'number'
          ? [
              {
                seats: option.seats,
                planName: tier.name,
                subtitle: tier.copy?.subtitle,
                monthlyPrice: option.price,
                currency: tier.currency,
              },
            ]
          : [],
      ),
    )
    .sort((a, b) => a.seats - b.seats)

const formatPrice = (amount: number, currency: string) =>
  new Intl.NumberFormat('en', { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount)

const TrialModal = ({ onClose }: { onClose: () => void }) => {
  const sizes = useMemo(trialSizes, [])
  const [seats, setSeats] = useState(sizes[0]?.seats)
  const size = sizes.find((candidate) => candidate.seats === seats) ?? sizes[0]
  if (!size) return null
  const plan = size.planName === 'Business' ? 'Business' : 'Starter'

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent size="xs" surface="card" padding="sm" showCloseButton={false} data-testid="claim-trial-modal">
        <div className="flex flex-col gap-6 pt-5">
          <div className="flex flex-col gap-1">
            <Typography variant="h3" as={DialogTitle}>
              {highlightSafePro(`Safe Pro ${size.planName}`)}
            </Typography>
            <Typography color="muted" className="min-h-[2lh]">
              {size.subtitle}{' '}
              <Link href={SAFE_PRO_PRICING_URL} target="_blank" rel="noopener noreferrer" variant="muted">
                Compare plans <ArrowUpRight />
              </Link>
            </Typography>
          </div>

          <Tabs value={String(size.seats)} onValueChange={(value) => setSeats(Number(value))}>
            <TabsList className="w-full" aria-label="Safe accounts">
              {sizes.map((option) => (
                <TabsTrigger key={option.seats} value={String(option.seats)}>
                  {option.seats} Safes
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>

          <ul className="grid grid-cols-2 gap-x-4 gap-y-2">
            {TRIAL_FEATURES.map(({ label, isBusinessOnly }) => {
              const text = typeof label === 'string' ? label : label[plan]
              const included = plan === 'Business' || !isBusinessOnly
              return (
                <li key={text} className="flex items-start gap-2">
                  <span aria-hidden className="flex size-5 shrink-0 items-center justify-center rounded-full bg-muted">
                    {included ? (
                      <Check className="size-3" strokeWidth={2} />
                    ) : (
                      <Minus className="size-3 text-muted-foreground" />
                    )}
                  </span>
                  <Typography variant="paragraph-small" color={included ? 'default' : 'muted'}>
                    {text}
                  </Typography>
                </li>
              )
            })}
          </ul>

          <div className="flex flex-col gap-2">
            <Typography variant="paragraph-small" color="muted" align="center">
              {size.monthlyPrice !== null && (
                <span className="line-through">{formatPrice(size.monthlyPrice, size.currency)}/mo</span>
              )}{' '}
              <span className="font-semibold text-badge-dot-success">Free for {TRIAL_DAYS} days</span>
            </Typography>
            <Button size="lg" weight="semibold" accentIcon className="w-full" onClick={onClose}>
              Start free trial
              <ArrowRight data-icon="inline-end" />
            </Button>
          </div>
          <Typography
            variant="paragraph-small"
            color="muted"
            align="center"
            className="flex items-center justify-center gap-1.5"
          >
            No card needed. You won&apos;t be charged after the trial ends.
            <InfoTip text={TRIAL_END_TOOLTIP} />
          </Typography>
        </div>
      </DialogContent>
    </Dialog>
  )
}

const SLIDES: Slide[] = [
  {
    id: 'pro',
    badge: <Sparkles size={16} strokeWidth={1.5} className="shrink-0 text-sidebar-foreground" />,
    title: (
      <span className="flex items-center gap-1.5">
        Safe
        <ProChip aria-label="Pro" style={{ width: 30, height: 20, flexShrink: 0 }} />
      </span>
    ),
    description: '14 days of Business free.\nNo card.',
    glow: true,
    cta: <ProLearnMore />,
  },
  {
    id: 'api',
    badge: (
      <img
        src="/images/spaces/api-sidebar.svg"
        alt="API"
        width={16}
        height={16}
        className="shrink-0 dark:brightness-0 dark:invert"
      />
    ),
    title: 'Safe API',
    description: 'Authenticated access, quotas and webhooks.',
    cta: (
      <Button
        variant="outline"
        size="xs"
        render={<a href={DEVELOPER_PORTAL_URL} target="_blank" rel="noopener noreferrer" />}
      >
        Get API key
        <ArrowUpRight data-icon="inline-end" className="text-foreground" />
      </Button>
    ),
  },
]

/** Prototype: one sidebar banner holding every new item, moving on every few seconds. */
// Calm rhythm for a banner off to the side: 7s a slide, two rounds, then it rests on the first slide.
const MAX_ROUNDS = 2

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

const SidebarBannerCarousel = () => {
  const cardRef = useRef<HTMLDivElement>(null)
  const [dismissed, setDismissed] = useState<string[]>([])
  const [lockedHeight, setLockedHeight] = useState<number>()
  const slides = SLIDES.filter((slide) => !dismissed.includes(slide.id))
  const loops = slides.length > 1
  // The first slide is repeated at the end, so the loop always moves forward and then snaps back unseen.
  const track = loops ? [...slides, slides[0]] : slides
  const [position, setPosition] = useState(0)
  const [advances, setAdvances] = useState(0)
  const [isAnimated, setIsAnimated] = useState(true)
  const [isHovered, setIsHovered] = useState(false)
  const [isStopped, setIsStopped] = useState(prefersReducedMotion)
  const active = loops ? position % slides.length : 0
  const isDone = advances >= MAX_ROUNDS * slides.length

  useEffect(() => {
    if (isHovered || isStopped || isDone || !loops) return
    const timer = setTimeout(() => {
      setIsAnimated(true)
      setPosition((current) => current + 1)
      setAdvances((current) => current + 1)
    }, AUTOPLAY_MS)
    return () => clearTimeout(timer)
  }, [position, isHovered, isStopped, isDone, loops])

  useEffect(() => {
    if (isAnimated) return
    const frame = requestAnimationFrame(() => requestAnimationFrame(() => setIsAnimated(true)))
    return () => cancelAnimationFrame(frame)
  }, [isAnimated])

  const onLoopEnd = () => {
    if (position < slides.length) return
    setIsAnimated(false)
    setPosition(0)
  }

  const dismiss = (id: string) => {
    // Keeps the card as tall as before, so it doesn't jump when a taller slide goes away.
    setLockedHeight(cardRef.current?.offsetHeight)
    setIsAnimated(false)
    setPosition(0)
    setDismissed((current) => [...current, id])
  }

  if (slides.length === 0) return null

  return (
    <div
      className="mb-2 flex flex-col gap-2"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      data-testid="sidebar-banner-carousel"
    >
      <div
        ref={cardRef}
        className="flex flex-col overflow-hidden rounded-lg bg-muted shadow-lg"
        style={{ minHeight: lockedHeight }}
        onClickCapture={() => setIsStopped(true)}
      >
        <div
          className={cn('flex flex-1', isAnimated && 'transition-transform duration-700 ease-out')}
          style={{ transform: `translateX(-${(loops ? position : 0) * 100}%)` }}
          onTransitionEnd={onLoopEnd}
        >
          {track.map((slide, index) => (
            <div
              key={`${slide.id}-${index}`}
              aria-hidden={index !== position}
              className="relative flex w-full shrink-0 flex-col items-start gap-2 px-2 py-3"
              style={slide.glow ? BRAND_GLOW : undefined}
            >
              <button
                type="button"
                className="absolute top-3 right-2 text-muted-foreground hover:text-foreground"
                onClick={() => dismiss(slide.id)}
                aria-label="Dismiss"
                data-testid={`dismiss-${slide.id}`}
              >
                <X className="size-4" />
              </button>
              {slide.badge}
              <div className="flex w-full flex-1 flex-col gap-1">
                <Typography variant="paragraph-small-bold" className="text-foreground">
                  {slide.title}
                </Typography>
                {slide.description && (
                  <Typography variant="paragraph-mini" color="muted" className="whitespace-pre-line">
                    {slide.description}
                  </Typography>
                )}
              </div>
              {slide.cta}
            </div>
          ))}
        </div>
      </div>

      {loops ? (
        <div className="flex h-1.5 justify-center gap-1.5">
          {slides.map((slide, index) => (
            <button
              key={slide.id}
              type="button"
              aria-label={`Show ${slide.id === 'pro' ? 'Safe Pro' : 'API'}`}
              aria-current={index === active}
              onClick={() => {
                setIsStopped(true)
                setIsAnimated(true)
                setPosition(index)
              }}
              className={cn(
                'h-1.5 rounded-full transition-all',
                index === active ? 'w-4 bg-foreground' : 'w-1.5 bg-muted-foreground/40',
              )}
            />
          ))}
        </div>
      ) : (
        lockedHeight !== undefined && <div className="h-1.5" aria-hidden />
      )}
    </div>
  )
}

const HIDE_API_ROW = `[data-sidebar="footer"] li:has([data-testid="api-cta-collapsed"]), [data-sidebar="footer"] li:has([data-testid="api-cta-sidebar"]) { display: none; }`

/** Puts the carousel at the top of the real sidebar footer, in place of the API row. */
const WithFooterCarousel = ({ children }: { children: ReactNode }) => {
  const [slot, setSlot] = useState<HTMLElement | null>(null)
  const [isTryProOpen, setIsTryProOpen] = useState(false)

  useEffect(() => {
    const item = document.createElement('li')
    item.className = 'group-data-[collapsible=icon]:hidden'
    const style = document.createElement('style')
    style.textContent = HIDE_API_ROW
    document.head.append(style)

    // The sidebar redraws while the story loads, so the slot is put back whenever it drops out.
    const mount = () => {
      if (item.isConnected) return
      const menu = document.querySelector('[data-sidebar="footer"] [data-sidebar="menu"]')
      if (!menu) return
      menu.prepend(item)
      setSlot(item)
    }
    const observer = new MutationObserver(mount)
    mount()
    observer.observe(document.body, { childList: true, subtree: true })
    return () => {
      observer.disconnect()
      item.remove()
      style.remove()
    }
  }, [])

  return (
    <>
      {children}
      {slot &&
        createPortal(
          <OpenTryProContext.Provider value={() => setIsTryProOpen(true)}>
            <SidebarBannerCarousel />
          </OpenTryProContext.Provider>,
          slot,
        )}
      {isTryProOpen && <TrialModal onClose={() => setIsTryProOpen(false)} />}
    </>
  )
}

const withFooterCarousel: Decorator = (Story) => (
  <WithFooterCarousel>
    <Story />
  </WithFooterCarousel>
)

const STORY_TITLE = 'Prototypes/Safe Pro tab in the sidebar'
const OVERVIEW_HREF = '/home'

type Page = 'overview' | 'safe-pro'
const PageContext = createContext<Page>('overview')

const setOverviewActive = (isActive: boolean) => {
  const overview = Array.from(document.querySelectorAll<HTMLAnchorElement>('[data-sidebar="content"] a')).find(
    (link) => new URL(link.href).pathname === OVERVIEW_HREF,
  )
  if (isActive) overview?.setAttribute('data-active', '')
  else overview?.removeAttribute('data-active')
}

/** Overview and Safe Pro in the sidebar switch the page in place, so it all lives in one story. */
const WithPageSwitch = ({ children }: { children: ReactNode }) => {
  const [page, setPage] = useState<Page>('overview')

  useEffect(() => setOverviewActive(page === 'overview'), [page])

  const onClickCapture = (event: MouseEvent<HTMLDivElement>) => {
    const link = (event.target as HTMLElement).closest('a')
    if (!link || link.target === '_blank') return
    const path = new URL(link.href).pathname
    if (path !== SAFE_PRO_HREF && path !== OVERVIEW_HREF) return
    event.preventDefault()
    setPage(path === SAFE_PRO_HREF ? 'safe-pro' : 'overview')
  }

  return (
    <PageContext.Provider value={page}>
      <WithSafeProRow isActive={page === 'safe-pro'}>
        <div onClickCapture={onClickCapture}>{children}</div>
      </WithSafeProRow>
    </PageContext.Provider>
  )
}

const withPageSwitch: Decorator = (Story) => (
  <WithPageSwitch>
    <Story />
  </WithPageSwitch>
)

const CurrentPage = () => (useContext(PageContext) === 'safe-pro' ? <SafeProPage /> : <Home />)

const prototypeSetup = createMockStory({
  scenario: 'efSafe',
  wallet: 'owner',
  layout: 'fullPage',
  pathname: OVERVIEW_HREF,
})

const tiers = buildPlanTiers(PAID_PLANS)

const SafeProPage = () => (
  <main>
    <div className="flex flex-col gap-6">
      <div className="flex items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          <Typography variant="h2" className="font-bold leading-[1] tracking-tight">
            Plans
          </Typography>
          <Typography color="muted">Advanced security and smarter controls for teams and power users.</Typography>
        </div>
        {/* Prototype: opens the Safe Pro demo video once it's ready. */}
        <Button variant="outline" className="shrink-0">
          Explore Safe Pro
        </Button>
      </div>
      <PlanCatalog tiers={tiers} location={PlanLocation.PLANS_PAGE} />
      <CompareFeaturesCard isExpanded={false} onExpandedChange={() => {}} />
      <SalesPromptCard />
    </div>
  </main>
)

const HIDE_DEV_TOGGLES = `[data-sidebar="footer"] > div:has(#dark-mode-toggle) { display: none; }`
// Prototype: tries Safe mint (#7FFAB7) as the dark theme's main green instead of #12FF80.
const DARK_MINT = `[data-theme='dark'], [data-theme='dark'] .shadcn-scope.dark {
  --primary: #7ffab7;
  --color-primary-main: #7ffab7;
  --color-static-text-brand: #7ffab7;
  --color-background-light-hover: #7ffab71a;
}`

/** Prototype: hides the non-production Dark mode and Use prod CGW switches. */
const WithoutDevToggles = ({ children }: { children: ReactNode }) => {
  useEffect(() => {
    const style = document.createElement('style')
    style.textContent = `${HIDE_DEV_TOGGLES}\n${DARK_MINT}`
    document.head.append(style)
    return () => style.remove()
  }, [])
  return <>{children}</>
}

const meta = {
  title: STORY_TITLE,
  component: SafeProPage,
  parameters: { layout: 'fullscreen' },
  decorators: [
    (Story) => (
      <WithoutDevToggles>
        <Story />
      </WithoutDevToggles>
    ),
  ],
} satisfies Meta<typeof SafeProPage>

export default meta
type Story = StoryObj<typeof meta>

export const SafeProTab: Story = {
  name: 'Safe Pro tab',
  loaders: [mswLoader],
  render: () => <CurrentPage />,
  parameters: prototypeSetup.parameters,
  decorators: [prototypeSetup.decorator, withPageSwitch],
}

export const BannerCarousel: Story = {
  name: 'Banner carousel, no tab',
  loaders: [mswLoader],
  render: () => <Home />,
  parameters: createMockStory({ scenario: 'efSafe', wallet: 'owner', layout: 'fullPage', pathname: '/home' })
    .parameters,
  decorators: [
    createMockStory({ scenario: 'efSafe', wallet: 'owner', layout: 'fullPage', pathname: '/home' }).decorator,
    withFooterCarousel,
  ],
}
