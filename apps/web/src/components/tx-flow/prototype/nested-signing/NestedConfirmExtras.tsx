import type { ReactElement, ReactNode } from 'react'
import { ArrowRight, Lock, LockKeyhole } from 'lucide-react'
import { Badge } from '@safe-global/views/components/ui/badge'
import { Button } from '@safe-global/views/components/ui/button'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@safe-global/views/components/ui/input-group'
import { Separator } from '@safe-global/views/components/ui/separator'
import { Tooltip, TooltipContent, TooltipTrigger } from '@safe-global/views/components/ui/tooltip'
import { Typography } from '@safe-global/views/components/ui/typography'
import TxSectionTitle from '@safe-global/views/components/tx-flow/common/TxSectionTitle'
import { GAS_FEE_TOOLTIP } from '@safe-global/views/features/gtf/components/shared/tooltips'
import InfoIcon from '@safe-global/views/assets/images/notifications/info.svg'
import { useCurrentChain } from '@/hooks/useChains'
import { SlotName, withSlot } from '@/components/tx-flow/slots'

// Copies of dev's Workspace note (no Workspace) and Fees (signer pays) for the prototype; this branch predates both

const WorkspaceNote = (): ReactElement => (
  <div className="flex flex-col gap-2">
    <TxSectionTitle>
      Workspace note
      <Badge variant="subtle" size="status" shape="status">
        <LockKeyhole aria-hidden />
        Pro
      </Badge>
    </TxSectionTitle>
    <InputGroup inputSize="hero">
      <InputGroupInput
        disabled
        aria-label="Workspace note"
        placeholder="Tell your signers why this transaction exists"
      />
      <InputGroupAddon align="inline-end">
        <Button size="sm">
          Explore Safe Pro
          <ArrowRight aria-hidden />
        </Button>
      </InputGroupAddon>
    </InputGroup>
    <Typography variant="paragraph-small" color="muted">
      Notes are now private and part of Safe Pro, for Safes in a Workspace.
      <span className="block">Public notes already written stay readable.</span>
    </Typography>
  </div>
)

const LockedPill = ({ children }: { children: ReactNode }): ReactElement => (
  <div className="flex h-10 items-center gap-2 rounded-full border border-border px-3">
    {children}
    <Lock className="size-4 text-muted-foreground" />
  </div>
)

const FeeRow = ({ label, value, tooltip }: { label: string; value: string; tooltip?: string }): ReactElement => (
  <div className="flex items-center justify-between py-2">
    <Typography variant="paragraph-small" className="flex items-center gap-1">
      {label}
      {tooltip && (
        <Tooltip>
          <TooltipTrigger render={<span className="inline-flex" />}>
            <InfoIcon className="size-4 text-[var(--color-border-main)]" />
          </TooltipTrigger>
          <TooltipContent>{tooltip}</TooltipContent>
        </Tooltip>
      )}
    </Typography>
    <Typography variant="paragraph-small" color="muted">
      {value}
    </Typography>
  </div>
)

const Fees = (): ReactElement => {
  const chain = useCurrentChain()
  const native = chain?.nativeCurrency

  return (
    <div className="flex flex-col gap-2">
      <Typography variant="paragraph-small-bold">Fees</Typography>
      <div className="rounded-lg border border-border">
        <div className="flex flex-wrap items-center justify-between gap-2 p-4">
          <div className="flex items-center gap-2">
            <Typography variant="paragraph-small" color="muted">
              Pay fees from:
            </Typography>
            <LockedPill>
              <Typography variant="paragraph-small-bold">Signer wallet</Typography>
            </LockedPill>
          </div>
          <div className="flex items-center gap-2">
            <Typography variant="paragraph-small" color="muted">
              Fees token:
            </Typography>
            <LockedPill>
              {native?.logoUri && <img src={native.logoUri} alt="" className="size-6" />}
              <Typography variant="paragraph-small-bold">{native?.symbol}</Typography>
            </LockedPill>
          </div>
        </div>
        <Separator />
        <div className="flex flex-col px-4 py-2">
          <FeeRow label="Execution fee" value="Free" />
          <FeeRow label="Gas fee" value="Calculated at execution" tooltip={GAS_FEE_TOOLTIP} />
        </div>
      </div>
    </div>
  )
}

export const PrototypeWorkspaceNote = withSlot({
  Component: WorkspaceNote,
  slotName: SlotName.Main,
  id: 'prototypeWorkspaceNote',
})

export const PrototypeFees = withSlot({ Component: Fees, slotName: SlotName.Main, id: 'prototypeFees' })
