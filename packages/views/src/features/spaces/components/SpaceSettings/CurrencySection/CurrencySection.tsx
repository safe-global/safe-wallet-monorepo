import type { ReactElement } from 'react'
import { ChartColumn, Lock, WalletCards } from 'lucide-react'

import { Alert, AlertDescription, AlertSeverityIcon, AlertTitle } from '@safe-global/views/components/ui/alert'
import { Badge } from '@safe-global/views/components/ui/badge'
import { Button } from '@safe-global/views/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@safe-global/views/components/ui/dialog'
import { Label } from '@safe-global/views/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@safe-global/views/components/ui/select'
import { Skeleton } from '@safe-global/views/components/ui/skeleton'
import { Typography } from '@safe-global/views/components/ui/typography'
import { cn } from '@safe-global/views/utils/cn'

import SpaceSettingsSection, { SpaceSettingsSectionTitle } from '../SpaceSettingsSection'

export type CurrencyHistoryEntry = {
  id: string
  code: string
  period: string
  lockedMonthEnds?: string
  isCurrent: boolean
}

export type CurrencyConfirmation = {
  title: string
  transition: string
  safeAccounts: string
  reports: string
  pastMonthEnds: string
  error?: string
}

export type CurrencySectionProps = {
  isLoading: boolean
  canEdit: boolean
  currencies: { value: string; label: string }[]
  selected: string
  currentLabel: string
  previewLabel: string
  preview: string
  isPreviewChanged: boolean
  history: CurrencyHistoryEntry[]
  isChanged: boolean
  confirmation?: CurrencyConfirmation
  onSelect: (code: string) => void
  onCancel: () => void
  onSave: () => void
  onCloseConfirmation: () => void
  onConfirm: () => void
}

const FIELD = 'flex h-12 items-center rounded-xl px-4'

const ConfirmationDialog = ({
  confirmation,
  onClose,
  onConfirm,
}: {
  confirmation?: CurrencyConfirmation
  onClose: () => void
  onConfirm: () => void
}): ReactElement => (
  <Dialog open={confirmation !== undefined} onOpenChange={(open) => !open && onClose()}>
    {confirmation && (
      <DialogContent showCloseButton={false} padding="md">
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <DialogTitle className="text-xl font-bold">{confirmation.title}</DialogTitle>
            <DialogDescription>{confirmation.transition}</DialogDescription>
          </div>
          <div className="flex flex-col gap-1">
            {[
              { icon: <WalletCards />, text: confirmation.safeAccounts },
              { icon: <ChartColumn />, text: confirmation.reports },
              { icon: <Lock />, text: confirmation.pastMonthEnds },
            ].map(({ icon, text }) => (
              <div
                key={text}
                className="flex items-start gap-3 rounded-lg bg-muted/50 px-3 py-2.5 text-muted-foreground [&_svg]:size-4.5 [&_svg]:shrink-0"
              >
                {icon}
                <Typography variant="paragraph-small" className="text-foreground">
                  {text}
                </Typography>
              </div>
            ))}
          </div>
          {confirmation.error && (
            <Alert variant="destructive">
              <AlertSeverityIcon variant="destructive" />
              <AlertTitle>{confirmation.error}</AlertTitle>
            </Alert>
          )}
          <div className="flex justify-end gap-2 pt-1">
            <Button variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button onClick={onConfirm}>Change currency</Button>
          </div>
        </div>
      </DialogContent>
    )}
  </Dialog>
)

export const CurrencySection = (props: CurrencySectionProps): ReactElement => (
  <SpaceSettingsSection aria-labelledby="currency-title">
    <SpaceSettingsSectionTitle id="currency-title" className="mb-1.5">
      Currency
    </SpaceSettingsSectionTitle>
    <Typography variant="paragraph-small" color="muted" as="p" className="mb-5">
      Used for the balances of every Safe account in this Workspace and for new reports.
    </Typography>

    <div className="flex flex-wrap items-stretch gap-4">
      <div className="flex w-70 max-w-full flex-col gap-1.5">
        <Label htmlFor="workspace-currency">Workspace currency</Label>
        {props.isLoading && <Skeleton className="h-12 w-full rounded-xl" />}
        {!props.isLoading && props.canEdit && (
          <Select
            items={props.currencies}
            value={props.selected}
            onValueChange={(value) => value && props.onSelect(value)}
          >
            <SelectTrigger id="workspace-currency" className="w-full data-[size=default]:min-h-12">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {props.currencies.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        {!props.isLoading && !props.canEdit && (
          <div
            id="workspace-currency"
            className={cn(FIELD, 'justify-between border border-border bg-muted/50 text-sm text-muted-foreground')}
          >
            {props.currentLabel}
            <Lock className="size-3.5" />
          </div>
        )}
      </div>
      <div className="flex min-w-55 flex-1 flex-col gap-1.5">
        <Label>{props.previewLabel}</Label>
        {props.isLoading ? (
          <Skeleton className="h-12 w-full rounded-xl" />
        ) : (
          <div className={cn(FIELD, props.isPreviewChanged ? 'bg-success-subtle' : 'bg-muted/50')}>
            <Typography variant="paragraph-bold" className="tabular-nums">
              {props.preview}
            </Typography>
          </div>
        )}
      </div>
    </div>

    <Alert className="mt-5">
      <Lock />
      <AlertTitle>Past reports keep their currency</AlertTitle>
      <AlertDescription>
        A change applies from now on. Month ends already on the Reports page stay in the currency they were captured in.
      </AlertDescription>
    </Alert>

    {props.history.length > 0 && (
      <>
        <Typography variant="paragraph-mini-bold" color="muted" as="p" className="mt-5 mb-2 uppercase tracking-wide">
          Currency history
        </Typography>
        <div className="divide-y divide-border rounded-xl border border-border">
          {props.history.map((entry) => (
            <div key={entry.id} className="flex items-center gap-4 px-4 py-2.5 text-sm">
              <span className="w-11 font-semibold">{entry.code}</span>
              <span className="text-muted-foreground">{entry.period}</span>
              <span className="ml-auto inline-flex items-center gap-1.5 text-muted-foreground">
                {entry.isCurrent && <Badge variant="brand">Current</Badge>}
                {entry.lockedMonthEnds && (
                  <>
                    <Lock className="size-3.5" />
                    {entry.lockedMonthEnds}
                  </>
                )}
              </span>
            </div>
          ))}
        </div>
      </>
    )}

    {props.canEdit ? (
      <div className="mt-5 flex justify-end gap-2">
        {props.isChanged && (
          <Button variant="outline" onClick={props.onCancel}>
            Cancel
          </Button>
        )}
        <Button disabled={!props.isChanged || props.isLoading} onClick={props.onSave}>
          Save
        </Button>
      </div>
    ) : (
      <Typography variant="paragraph-small" color="muted" as="p" className="mt-4">
        Only an admin can change the currency.
      </Typography>
    )}

    <ConfirmationDialog
      confirmation={props.confirmation}
      onClose={props.onCloseConfirmation}
      onConfirm={props.onConfirm}
    />
  </SpaceSettingsSection>
)
