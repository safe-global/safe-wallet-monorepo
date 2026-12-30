import { useEffect, useState, type ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react'
import { getRouter } from '@storybook/nextjs/router.mock'
import { AppRoutes } from '@/config/routes'
import WizardReady from './WizardReady'
import { WIZARD_STEPS, type WizardStepId } from './steps'
import InviteStep from './steps/InviteStep'
import NameStep from './steps/NameStep'
import PlanStep from './steps/PlanStep'
import SafesStep from './steps/SafesStep'
import SurveyStep from './steps/SurveyStep'
import { wizardStepStory } from './steps/wizardSteps.storyData'

// Prototype: the real setup steps, clickable from the first to the last, as "Set up Workspace" opens them.
const STEP_COMPONENTS: Record<WizardStepId, () => ReactElement> = {
  name: NameStep,
  plan: PlanStep,
  safes: SafesStep,
  invite: InviteStep,
  survey: SurveyStep,
}

const stepOfUrl = (url: unknown): WizardStepId | null => {
  const pathname = typeof url === 'string' ? url.split(/[?#]/)[0] : (url as { pathname?: string })?.pathname
  return WIZARD_STEPS.find((step) => step.route === pathname)?.id ?? null
}

const WorkspaceSetupFlow = () => {
  const [step, setStep] = useState<WizardStepId>('name')

  useEffect(() => {
    const router = getRouter()
    const go = async (url: unknown) => {
      const next = stepOfUrl(url)
      if (next) {
        router.pathname = WIZARD_STEPS.find((s) => s.id === next)?.route ?? router.pathname
        setStep(next)
      }
      return true
    }
    router.push.mockImplementation(go)
    router.replace.mockImplementation(go)
  }, [])

  const Step = STEP_COMPONENTS[step]
  return (
    <WizardReady>
      <Step key={step} />
    </WizardReady>
  )
}

const meta = {
  title: 'Prototypes/Workspace setup after an upsell',
  component: WorkspaceSetupFlow,
  ...wizardStepStory(AppRoutes.welcome.createSpace),
} satisfies Meta<typeof WorkspaceSetupFlow>

export default meta
type Story = StoryObj<typeof meta>

export const Clickable: Story = {}
