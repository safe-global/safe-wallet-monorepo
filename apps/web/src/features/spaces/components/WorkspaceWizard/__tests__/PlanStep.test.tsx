import { http, HttpResponse } from 'msw'
import { GATEWAY_URL } from '@/config/gateway'
import { AppRoutes } from '@/config/routes'
import type { WorkspaceDraft } from '../../../public/store/workspaceDraftSlice'
import { getStoreInstance } from '@/store'
import { server } from '@/tests/server'
import { signedInAuthState } from '@/tests/builders/authState'
import { trialPaymentLinkBuilder } from '@/tests/builders/trialPaymentLink'
import { fakeUserId, fakeWorkspaceName, workspaceDraftBuilder } from '@/tests/builders/workspaceDraft'
import { trialPlansHandler, userHandler, workspacesHandler } from '@/tests/msw/workspaceWizard'
import { renderWithUserEvent, screen, waitFor } from '@/tests/test-utils'
import PlanStep from '../steps/PlanStep'
import WizardReady from '../WizardReady'

jest.mock('@/hooks/useIsSafeProEnabled', () => ({
  useIsSafeProEnabled: () => true,
  useSafeProFlag: () => true,
}))
jest.mock('@/hooks/useIsSurveyEnabled', () => ({ __esModule: true, default: () => false }))

const STARTER = trialPaymentLinkBuilder({ planName: 'Starter', seats: 2 }).build()
const BUSINESS_5 = trialPaymentLinkBuilder({ planName: 'Business', seats: 5 }).build()
const BUSINESS_20 = trialPaymentLinkBuilder({ planName: 'Business', seats: 20 }).build()

const renderPlanStep = (changes: Partial<WorkspaceDraft> = {}) => {
  const ownerId = fakeUserId()
  server.use(userHandler(ownerId), workspacesHandler())
  const draft = workspaceDraftBuilder()
    .with({ ownerId, name: fakeWorkspaceName(), ...changes })
    .build()
  const push = jest.fn(() => Promise.resolve(true))
  const view = renderWithUserEvent(
    <WizardReady>
      <PlanStep />
    </WizardReady>,
    {
      routerProps: { push },
      initialReduxState: { auth: signedInAuthState(), workspaceDraft: draft },
    },
  )
  return { ...view, push }
}

const nextButton = () => screen.getByRole('button', { name: 'Next' })

const savedPlan = () => getStoreInstance().getState().workspaceDraft.paymentLinkId

describe('PlanStep', () => {
  beforeEach(() => localStorage.clear())

  it('names the largest size on offer next to the sales link', async () => {
    server.use(trialPlansHandler([STARTER, trialPaymentLinkBuilder({ seats: 10 }).build()]))

    renderPlanStep()

    expect(await screen.findByText(/More than 10 Safes\?/)).toBeInTheDocument()
  })

  it('opens on the smallest Business size when the draft has no plan', async () => {
    server.use(trialPlansHandler([BUSINESS_20, STARTER, BUSINESS_5]))

    renderPlanStep()

    expect(await screen.findByRole('tab', { name: '5 Safes' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual(['2 Safes', '5 Safes', '20 Safes'])
  })

  it('opens on the smallest size when no Business size is on offer', async () => {
    server.use(trialPlansHandler([trialPaymentLinkBuilder({ planName: 'Starter', seats: 10 }).build(), STARTER]))

    renderPlanStep()

    expect(await screen.findByRole('tab', { name: '2 Safes' })).toHaveAttribute('aria-selected', 'true')
  })

  it('opens on the size saved in the draft, Starter included', async () => {
    server.use(trialPlansHandler([STARTER, BUSINESS_5]))

    renderPlanStep({ paymentLinkId: STARTER.id })

    expect(await screen.findByRole('tab', { name: '2 Safes' })).toHaveAttribute('aria-selected', 'true')
  })

  it('saves the shown size and goes to the Safes step on Next', async () => {
    server.use(trialPlansHandler([STARTER, BUSINESS_5, BUSINESS_20]))
    const { user, push } = renderPlanStep()
    await waitFor(() => expect(nextButton()).toBeEnabled())

    await user.click(nextButton())

    expect(savedPlan()).toBe(BUSINESS_5.id)
    expect(push).toHaveBeenCalledWith({ pathname: AppRoutes.welcome.selectSafes, query: {} })
  })

  it('saves the size the user picked on Next', async () => {
    server.use(trialPlansHandler([STARTER, BUSINESS_5]))
    const { user } = renderPlanStep()
    await waitFor(() => expect(nextButton()).toBeEnabled())

    await user.click(screen.getByRole('tab', { name: '2 Safes' }))
    await user.click(nextButton())

    expect(savedPlan()).toBe(STARTER.id)
  })

  it('keeps the plan of the draft when the user goes back without picking one', async () => {
    server.use(trialPlansHandler([STARTER, BUSINESS_5]))
    const { user, push } = renderPlanStep({ paymentLinkId: 'plink_withdrawn' })
    await waitFor(() => expect(nextButton()).toBeEnabled())

    await user.click(screen.getByRole('button', { name: 'Back' }))

    expect(savedPlan()).toBe('plink_withdrawn')
    expect(push).toHaveBeenCalledWith({ pathname: AppRoutes.welcome.createSpace, query: {} })
  })

  it('shows the plans after a retry when they failed to load', async () => {
    let attempts = 0
    server.use(
      http.get(`${GATEWAY_URL}/v1/billing/trial-plans`, () => {
        attempts += 1
        return attempts === 1 ? new HttpResponse(null, { status: 500 }) : HttpResponse.json([STARTER])
      }),
    )
    const { user } = renderPlanStep()

    await user.click(await screen.findByRole('button', { name: 'Try again' }))

    expect(await screen.findByRole('tab', { name: '2 Safes' })).toBeInTheDocument()
  })
})
