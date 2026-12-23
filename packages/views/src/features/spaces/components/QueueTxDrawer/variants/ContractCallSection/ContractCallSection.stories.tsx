import type { Meta, StoryObj } from '@storybook/react'
import ContractCallSection from './ContractCallSection'
import {
  ADDRESS_ARGUMENT_ROWS,
  EXPANDED_SECTIONS,
  POLICY_SECTIONS,
  renderStoryParty,
  TYPE_SECTIONS,
} from '../../storyData'
import { TypeSectionKind, type TypeSectionProps } from '../types'

const { kind: _kind, ...call } = TYPE_SECTIONS[TypeSectionKind.CONTRACT_CALL] as Extract<
  TypeSectionProps,
  { kind: TypeSectionKind.CONTRACT_CALL }
>

const meta = {
  title: 'Features/Spaces/Transactions/QueueTxDrawer/ContractCallSection',
  component: ContractCallSection,
  parameters: { layout: 'padded' },
  decorators: [
    (Story) => (
      <div className="max-w-[560px]">
        <Story />
      </div>
    ),
  ],
  args: { ...call, sections: EXPANDED_SECTIONS, renderParty: renderStoryParty },
} satisfies Meta<typeof ContractCallSection>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

/** `address` arguments show as parties, and each item of an `address[]` the same way */
export const AddressArguments: Story = { args: { rows: ADDRESS_ARGUMENT_ROWS } }

/** A call that configures the policy guard lists its configurations, grouped by intent, in place of the raw argument */
export const PolicyConfigurations: Story = { args: POLICY_SECTIONS.apply }

/** A request carries only its root, so the configurations read from the server sit under it */
export const PolicyConfigurationsOfRequest: Story = { args: POLICY_SECTIONS.request }

export const PolicyConfigurationsLoading: Story = { args: POLICY_SECTIONS.requestLoading }
