import { useId, type ReactElement, type ReactNode } from 'react'
import { Checkbox } from '@safe-global/views/components/ui/checkbox'
import { Typography } from '@safe-global/views/components/ui/typography'

/** What the user must confirm before they can proceed: `summary` above a checkbox labelled `label` */
export interface Acknowledgement {
  summary: ReactNode
  label: ReactNode
}

export interface AcknowledgementBoxProps {
  acknowledgement: Acknowledgement
  isAcknowledged: boolean
  onAcknowledgedChange: (isAcknowledged: boolean) => void
}

const AcknowledgementBox = ({
  acknowledgement,
  isAcknowledged,
  onAcknowledgedChange,
}: AcknowledgementBoxProps): ReactElement => {
  const checkboxId = useId()
  const labelId = useId()

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-border p-3">
      {acknowledgement.summary}
      <label htmlFor={checkboxId} className="flex cursor-pointer items-start gap-3 px-1">
        <Checkbox
          id={checkboxId}
          aria-labelledby={labelId}
          checked={isAcknowledged}
          onCheckedChange={(checked) => onAcknowledgedChange(checked === true)}
          className="mt-0.5"
        />
        <Typography id={labelId} variant="paragraph-small">
          {acknowledgement.label}
        </Typography>
      </label>
    </div>
  )
}

export default AcknowledgementBox
