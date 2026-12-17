import type { ReactElement } from 'react'
import { ChartColumn, Lock, WalletCards } from 'lucide-react'

import { Alert, AlertDescription, AlertSeverityIcon, AlertTitle } from '@safe-global/views/components/ui/alert'
import { Button } from '@safe-global/views/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@safe-global/views/components/ui/dialog'
import { Label } from '@safe-global/views/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@safe-global/views/components/ui/select'
import { Skeleton } from '@safe-global/views/components/ui/skeleton'
import { Spinner } from '@safe-global/views/components/ui/spinner'
import { Typography } from '@safe-global/views/components/ui/typography'
import { cn } from '@safe-global/views/utils/cn'

import { PAST_MONTH_ENDS_NOTE } from '@safe-global/views/features/spaces/components/Reports/copy'
import ErrorAlert from '@safe-global/views/features/spaces/components/SpaceSettings/ErrorAlert'
import SpaceSettingsSection, {
  SpaceSettingsSectionTitle,
} from '@safe-global/views/features/spaces/components/SpaceSettings/SpaceSettingsSection'

export type CurrencyConfirmation = {
  /** "USD · US Dollar" */
  currentLabel: string
  /** "EUR" */
  next: string
  /** "EUR · Euro" */
  nextLabel: string
  /** Why the save failed, shown under the error */
  saveError?: string
  isSaving: boolean
}

export type CurrencySectionProps = {
  isLoading: boolean
  canEdit: boolean
  currencies: { value: string; label: string }[]
  selected: string
  currentLabel: string
  /** The total in the selected currency, undefined while it loads. */
  preview?: string
  /** The total could not be read, so no number is shown */
  isPreviewFailed?: boolean
  isChanged: boolean
  confirmation?: CurrencyConfirmation
  onSelect: (code: string) => void
  onCancel: () => void
  onSave: () => void
  onCloseConfirmation: () => void
  onConfirm: () => void
}

const SAVE_ERROR = 'The currency could not be changed. Nothing was saved. Try again.'
export const LOAD_ERROR = 'The Workspace currency could not be loaded. Reload the page to try again.'
const PREVIEW_LOADING = '—'
export const PREVIEW_ERROR = 'The total could not be loaded'
const FIELD = 'flex h-12 items-center rounded-xl px-4'
const READ_ONLY_FIELD = cn(FIELD, 'justify-between border border-border bg-muted/50 text-sm text-muted-foreground')
const CONSEQUENCE = cn(
  'flex items-start gap-3 rounded-lg bg-muted/50 px-3 py-2.5 text-muted-foreground',
  '[&_svg]:size-4.5 [&_svg]:shrink-0',
)

const consequencesOf = (next: string) => [
  { icon: <WalletCards />, text: `All Safe accounts show balances in ${next}, for every member.` },
  { icon: <ChartColumn />, text: `Reports use ${next} for Now and for future month ends.` },
  { icon: <Lock />, text: PAST_MONTH_ENDS_NOTE },
]

const ConfirmationBody = ({
  confirmation,
  onClose,
  onConfirm,
}: {
  confirmation: CurrencyConfirmation
  onClose: () => void
  onConfirm: () => void
}): ReactElement => (
  <div className="flex flex-col gap-4">
    <div className="flex flex-col gap-1.5">
      <DialogTitle className="text-xl font-bold">Change currency to {confirmation.next}?</DialogTitle>
      <DialogDescription>
        {confirmation.currentLabel} → {confirmation.nextLabel}
      </DialogDescription>
    </div>
    <div className="flex flex-col gap-1">
      {consequencesOf(confirmation.next).map(({ icon, text }) => (
        <div key={text} className={CONSEQUENCE}>
          {icon}
          <Typography variant="paragraph-small" className="text-foreground">
            {text}
          </Typography>
        </div>
      ))}
    </div>
    {confirmation.saveError && (
      <Alert variant="destructive">
        <AlertSeverityIcon variant="destructive" />
        <AlertTitle>{SAVE_ERROR}</AlertTitle>
        <AlertDescription>{confirmation.saveError}</AlertDescription>
      </Alert>
    )}
    <div className="flex justify-end gap-2 pt-1">
      <Button variant="outline" disabled={confirmation.isSaving} onClick={onClose}>
        Cancel
      </Button>
      <Button disabled={confirmation.isSaving} onClick={onConfirm}>
        {confirmation.isSaving && <Spinner />}
        Change currency
      </Button>
    </div>
  </div>
)

const ConfirmationDialog = ({
  confirmation,
  onClose,
  onConfirm,
}: {
  confirmation?: CurrencyConfirmation
  onClose: () => void
  onConfirm: () => void
}): ReactElement => (
  // Closing while saving would hide a failed save
  <Dialog open={confirmation !== undefined} onOpenChange={(open) => !open && !confirmation?.isSaving && onClose()}>
    {confirmation && (
      <DialogContent showCloseButton={false} padding="md">
        <ConfirmationBody confirmation={confirmation} onClose={onClose} onConfirm={onConfirm} />
      </DialogContent>
    )}
  </Dialog>
)

const CurrencyField = (props: CurrencySectionProps): ReactElement => {
  if (props.isLoading) {
    return <Skeleton className="h-12 w-full rounded-xl" />
  }
  if (!props.canEdit) {
    return (
      <div id="workspace-currency" className={READ_ONLY_FIELD}>
        {props.currentLabel}
        <Lock className="size-3.5" />
      </div>
    )
  }
  return (
    <Select items={props.currencies} value={props.selected} onValueChange={(value) => value && props.onSelect(value)}>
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
  )
}

const PreviewField = ({
  isLoading,
  isChanged,
  selected,
  preview,
  isPreviewFailed,
}: CurrencySectionProps): ReactElement => (
  <div className="flex min-w-55 flex-1 flex-col gap-1.5">
    <Label>{isChanged ? `Total balance in ${selected}` : 'Total balance today'}</Label>
    {isLoading ? (
      <Skeleton className="h-12 w-full rounded-xl" />
    ) : isPreviewFailed ? (
      <div className={cn(FIELD, 'bg-muted/50 text-sm text-muted-foreground')}>{PREVIEW_ERROR}</div>
    ) : (
      <div className={cn(FIELD, isChanged ? 'bg-success-subtle' : 'bg-muted/50')}>
        <Typography variant="paragraph-bold" className="tabular-nums">
          {preview ?? PREVIEW_LOADING}
        </Typography>
      </div>
    )}
  </div>
)

const SaveActions = ({ canEdit, isChanged, isLoading, onCancel, onSave }: CurrencySectionProps): ReactElement =>
  canEdit ? (
    <div className="mt-5 flex justify-end gap-2">
      {isChanged && (
        <Button variant="outline" onClick={onCancel}>
          Cancel
        </Button>
      )}
      <Button disabled={!isChanged || isLoading} onClick={onSave}>
        Save
      </Button>
    </div>
  ) : (
    <Typography variant="paragraph-small" color="muted" as="p" className="mt-4">
      Only an admin can change the currency.
    </Typography>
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
        <CurrencyField {...props} />
      </div>
      <PreviewField {...props} />
    </div>

    <Alert className="mt-5">
      <Lock />
      <AlertTitle>Past reports keep their currency</AlertTitle>
      <AlertDescription>
        A change applies from now on. Month ends already on the Reports page stay in the currency they were captured in.
      </AlertDescription>
    </Alert>

    <SaveActions {...props} />

    <ConfirmationDialog
      confirmation={props.confirmation}
      onClose={props.onCloseConfirmation}
      onConfirm={props.onConfirm}
    />
  </SpaceSettingsSection>
)

/** The section when the Workspace currency could not be loaded. */
export const CurrencySectionLoadFailed = (): ReactElement => (
  <SpaceSettingsSection aria-labelledby="currency-title">
    <SpaceSettingsSectionTitle id="currency-title">Currency</SpaceSettingsSectionTitle>
    <ErrorAlert error={LOAD_ERROR} />
  </SpaceSettingsSection>
)
