import type { Meta, StoryObj } from '@storybook/react'
import type { ReactNode } from 'react'
import SecuritySection from './SecuritySection'
import type { QueueTxSecurity, QueueTxSecurityVerdict } from '../../types'
import { EXPANDED_SECTIONS, SECURITY_ISSUES, storySecurity } from '../../storyData'

const meta = {
  title: 'Features/Spaces/Transactions/QueueTxDrawer/SecuritySection',
  component: SecuritySection,
  parameters: { layout: 'padded' },
  decorators: [
    (Story) => (
      <div className="max-w-[560px]">
        <Story />
      </div>
    ),
  ],
  args: { security: storySecurity, issues: [], sections: EXPANDED_SECTIONS, reviewRequest: 0 },
} satisfies Meta<typeof SecuritySection>

export default meta
type Story = StoryObj<typeof meta>

const text = (value: string): ReactNode => <span className="text-sm">{value}</span>

// Each verdict is what the app's getSecurityVerdict (utils/security.ts) gives for the checks shown beside it
const security = (verdict: QueueTxSecurityVerdict, hypernative?: string, simulation?: string): QueueTxSecurity => ({
  ...storySecurity,
  hypernative: hypernative ? text(hypernative) : undefined,
  simulation: simulation ? text(simulation) : storySecurity.simulation,
  verdict,
})

/** Simulation not run, Hypernative not shown */
export const Default: Story = {}

/** Hypernative passed, simulation not run */
export const PartlyPassed: Story = {
  args: { security: security({ state: 'partial', label: '1 of 2 passed' }, 'No threats found') },
}

/** Both checks passed */
export const Passed: Story = {
  args: {
    security: security({ state: 'passed', label: '2 of 2 passed' }, 'No threats found', 'Simulation successful'),
  },
}

/** Hypernative has information, which isn't a pass */
export const InfoAvailable: Story = {
  args: {
    security: security(
      { state: 'partial', label: '1 of 2 passed · info available' },
      'Info available',
      'Simulation successful',
    ),
  },
}

export const Issues: Story = {
  args: { security: security({ state: 'issues', label: '1 issue' }, 'Threat found', 'Simulation successful') },
}

/** Findings list first, most severe first, and the header counts them */
export const WithFindings: Story = {
  args: {
    issues: [
      SECURITY_ISSUES.untrusted,
      SECURITY_ISSUES.delegate,
      SECURITY_ISSUES.toSelf,
      SECURITY_ISSUES.trustedDelegate,
    ],
  },
}
