import { startTransition, useState, type ReactNode } from 'react'
import { ArrowUpRight, Code, Layers, Repeat } from 'lucide-react'
import type { Meta, StoryObj } from '@storybook/react'
import { expect, fn, screen, userEvent } from 'storybook/test'
import { Button } from '@safe-global/views/components/ui/button'
import QueueTxDrawer, {
  QueueTxDrawerContent,
  QueueTxDrawerLoadError,
  QueueTxDrawerLoading,
  QueueTxDrawerNotFound,
} from './QueueTxDrawer'
import type { QueueTxDrawerModel, SectionsState } from './types'
import { TypeSectionKind } from './variants/types'
import {
  baseModel,
  conflictsModel,
  SECURITY_ISSUES,
  DEFAULT_SECTIONS,
  loadingModel,
  renderStoryMenu,
  renderStoryParty,
  storySlots,
  storyTransactionNote,
  TYPE_SECTIONS,
} from './storyData'

const DrawerStory = ({
  model,
  withPrimary = true,
  typeIcon = <ArrowUpRight className="text-destructive" />,
  transactionNote,
}: {
  model: QueueTxDrawerModel
  withPrimary?: boolean
  typeIcon?: ReactNode
  transactionNote?: ReturnType<typeof storyTransactionNote>
}) => {
  const [sections, setSections] = useState<SectionsState>(DEFAULT_SECTIONS)
  return (
    <QueueTxDrawer open onClose={fn()} ariaLabel="Transaction #42">
      <QueueTxDrawerContent
        model={model}
        slots={{
          ...storySlots,
          typeIcon,
          primary: withPrimary ? <Button>Sign</Button> : undefined,
          menu: renderStoryMenu(withPrimary ? 'ghost' : 'outline'),
          transactionNote,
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
        ],
      },
      typeSection: TYPE_SECTIONS[TypeSectionKind.SWAP_ORDER],
    },
    typeIcon: <Repeat />,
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

export const Conflicts: Story = { args: { model: conflictsModel, withPrimary: false } }

/** The Transaction note first, then the public note, above Summary. The author can still delete it. */
export const Notes: Story = {
  args: { model: conflictsModel, withPrimary: false, transactionNote: storyTransactionNote('deletable') },
}

/** On a plan without notes, the Transaction note is hidden; the public note stays readable */
export const HiddenNote: Story = {
  args: { model: conflictsModel, withPrimary: false, transactionNote: storyTransactionNote('hidden') },
}

/** With nothing readable, the hidden note moves after Summary */
export const HiddenNoteOnly: Story = {
  args: {
    model: { ...conflictsModel, note: undefined },
    withPrimary: false,
    transactionNote: storyTransactionNote('hidden'),
  },
}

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
