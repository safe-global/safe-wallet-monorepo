import { startTransition, useState, type ReactNode } from 'react'
import { ArrowUpRight, Code, GitBranch, Layers, Repeat } from 'lucide-react'
import type { Meta, StoryObj } from '@storybook/react'
import { expect, fn, screen, userEvent } from 'storybook/test'
import { Button } from '@safe-global/views/components/ui/button'
import QueueTxDrawer, {
  QueueTxDrawerContent,
  QueueTxDrawerLoadError,
  QueueTxDrawerLoading,
  QueueTxDrawerNotFound,
} from './QueueTxDrawer'
import type { NestedTxSlot } from './components/NestedTxSection/NestedTxSection'
import type { QueueTxDrawerModel, SectionsState } from './types'
import { TypeSectionKind } from './variants/types'
import {
  baseModel,
  conflictsModel,
  OWNER_A,
  SAFE_ADDRESS,
  SECURITY_ISSUES,
  DEFAULT_SECTIONS,
  loadingModel,
  NESTED_POLICY_ISSUE,
  nestedApprovalModel,
  renderStoryMenu,
  renderStoryParty,
  storyNested,
  storySlots,
  TYPE_SECTIONS,
} from './storyData'

const DrawerStory = ({
  model,
  withPrimary = true,
  typeIcon = <ArrowUpRight className="text-destructive" />,
  nested,
}: {
  model: QueueTxDrawerModel
  withPrimary?: boolean
  typeIcon?: ReactNode
  nested?: NestedTxSlot
}) => {
  const [sections, setSections] = useState<SectionsState>(DEFAULT_SECTIONS)
  return (
    <QueueTxDrawer open onClose={fn()} ariaLabel="Transaction #42">
      <QueueTxDrawerContent
        model={model}
        slots={{
          ...storySlots,
          typeIcon,
          nested,
          primary: withPrimary ? <Button>Sign</Button> : undefined,
          menu: renderStoryMenu(withPrimary ? 'ghost' : 'outline'),
        }}
        navigation={{ onPrevious: fn(), onNext: fn(), hasPrevious: true, hasNext: true, position: '3 of 12' }}
        sections={sections}
        // A transition, as the app does: opening every section is a large render
        onToggleSections={() =>
          startTransition(() =>
            setSections((prev) => ({
              mode: prev.mode === 'expanded' ? 'collapsed' : 'expanded',
              version: prev.version + 1,
            })),
          )
        }
        renderParty={renderStoryParty}
        linkCopied={false}
        onCopyLink={fn()}
      />
    </QueueTxDrawer>
  )
}

const meta = {
  title: 'Features/Spaces/Transactions/QueueTxDrawer',
  component: DrawerStory,
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof DrawerStory>

export default meta
type Story = StoryObj<typeof meta>

export const Transfer: Story = { args: { model: baseModel } }

export const Batch: Story = {
  args: {
    model: {
      ...baseModel,
      header: { ...baseModel.header, title: 'Batch of 12 actions' },
      typeSection: TYPE_SECTIONS[TypeSectionKind.BATCH],
    },
    typeIcon: <Layers />,
  },
}

export const SwapOrder: Story = {
  args: {
    model: {
      ...baseModel,
      header: { ...baseModel.header, title: 'Swap WETH for USDC' },
      summary: {
        ...baseModel.summary,
        rows: [
          { label: 'Sell', value: { kind: 'token', amount: '1 WETH' } },
          { label: 'Buy', value: { kind: 'token', amount: '3,000 USDC', detail: 'minimum' } },
          {
            id: 'to',
            label: 'Recipient',
            value: { kind: 'party', party: { address: SAFE_ADDRESS, name: 'Treasury' }, tag: 'This Safe' },
          },
        ],
      },
      typeSection: TYPE_SECTIONS[TypeSectionKind.SWAP_ORDER],
    },
    typeIcon: <Repeat />,
  },
}

/** What the swap buys goes to another address, so Security opens on the warning */
export const SwapOrderOtherRecipient: Story = {
  args: {
    model: {
      ...baseModel,
      header: { ...baseModel.header, title: 'Swap WETH for USDC' },
      summary: {
        ...baseModel.summary,
        rows: [
          { label: 'Sell', value: { kind: 'token', amount: '1 WETH' } },
          { label: 'Buy', value: { kind: 'token', amount: '3,000 USDC', detail: 'minimum' } },
          { id: 'to', label: 'Recipient', value: { kind: 'party', party: { address: OWNER_A } } },
        ],
      },
      issues: [SECURITY_ISSUES.otherRecipient],
      securityOpen: true,
      typeSection: TYPE_SECTIONS[TypeSectionKind.SWAP_ORDER],
    },
    typeIcon: <Repeat />,
  },
}

export const SpendingLimit: Story = {
  args: {
    model: {
      ...baseModel,
      header: { ...baseModel.header, title: 'Set spending limit' },
      summary: {
        ...baseModel.summary,
        rows: [
          { label: 'Beneficiary', value: { kind: 'party', party: { address: OWNER_A, name: 'Alice' } } },
          { id: 'amount', label: 'Amount', value: { kind: 'token', amount: '500 USDC' } },
          { label: 'Resets', value: { kind: 'text', text: '1 week' } },
        ],
      },
    },
    typeIcon: <Code />,
  },
}

export const ContractCall: Story = {
  args: {
    model: {
      ...baseModel,
      header: { ...baseModel.header, title: 'Call setApprovalForAll' },
      typeSection: TYPE_SECTIONS[TypeSectionKind.CONTRACT_CALL],
    },
    typeIcon: <Code />,
  },
}

/** The original transaction reads like the drawer's own Batch section, under its own title */
export const NestedSafeApproval: Story = {
  args: { model: nestedApprovalModel, nested: storyNested.batch, typeIcon: <GitBranch /> },
}

export const NestedSafeApprovalContractCall: Story = {
  args: { model: nestedApprovalModel, nested: storyNested.contractCall, typeIcon: <GitBranch /> },
}

/** A call the gateway couldn't decode shows its raw data */
export const NestedSafeApprovalUndecoded: Story = {
  args: { model: nestedApprovalModel, nested: storyNested.undecoded, typeIcon: <GitBranch /> },
}

/** The order's status is a row, so the heading keeps only Open */
export const NestedSafeApprovalSwap: Story = {
  args: { model: nestedApprovalModel, nested: storyNested.swap, typeIcon: <GitBranch /> },
}

/** The original transaction's own warnings show in the parent's Security section */
export const NestedSafeApprovalAddSigner: Story = {
  args: {
    model: { ...nestedApprovalModel, issues: [NESTED_POLICY_ISSUE], securityOpen: true },
    nested: storyNested.addSigner,
    typeIcon: <GitBranch />,
  },
}

/** A transfer fits in rows, like Summary */
export const NestedSafeApprovalTransfer: Story = {
  args: { model: nestedApprovalModel, nested: storyNested.transfer, typeIcon: <GitBranch /> },
}

export const NestedSafeApprovalLoading: Story = {
  args: { model: nestedApprovalModel, nested: storyNested.loading, typeIcon: <GitBranch /> },
}

export const NestedSafeApprovalError: Story = {
  args: { model: nestedApprovalModel, nested: storyNested.error, typeIcon: <GitBranch /> },
}

export const Conflicts: Story = { args: { model: conflictsModel, withPrimary: false } }

export const SecurityFindings: Story = {
  args: {
    model: {
      ...baseModel,
      issues: [SECURITY_ISSUES.lookalike, SECURITY_ISSUES.unverifiedToken, SECURITY_ISSUES.trustedDelegate],
      securityOpen: true,
    },
  },
}

export const Loading: Story = { args: { model: loadingModel } }

export const DetailsFailed: Story = {
  args: { model: { ...baseModel, technical: { state: 'error', onRetry: fn() }, detailsError: { onRetry: fn() } } },
}

export const ExpandAll: Story = {
  args: { model: { ...conflictsModel, hint: 'Sign now; it can execute once #40 has.' } },
  play: async () => {
    await userEvent.click(await screen.findByRole('button', { name: 'Expand all sections' }))
    await expect(await screen.findByText('Monthly payroll for the design contractors.')).toBeVisible()
  },
}

/** The queue the transaction comes from is still loading */
export const LoadingQueue: Story = {
  args: { model: baseModel },
  render: () => (
    <QueueTxDrawer open onClose={fn()}>
      <QueueTxDrawerLoading />
    </QueueTxDrawer>
  ),
}

export const LoadError: Story = {
  args: { model: baseModel },
  render: () => (
    <QueueTxDrawer open onClose={fn()}>
      <QueueTxDrawerLoadError onRetry={fn()} />
    </QueueTxDrawer>
  ),
}

export const NotFound: Story = {
  args: { model: baseModel },
  render: () => (
    <QueueTxDrawer open onClose={fn()}>
      <QueueTxDrawerNotFound />
    </QueueTxDrawer>
  ),
}
