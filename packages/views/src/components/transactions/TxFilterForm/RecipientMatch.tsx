import { RadioGroup, RadioGroupItem } from '@safe-global/views/components/ui/radio-group'
import { InfoTooltip } from '@safe-global/views/components/common/InfoTooltip'
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from '@safe-global/views/components/ui/field'

enum RecipientMatchOption {
  PAID = 'paid',
  CALLED = 'called',
}

const RECIPIENT_MATCH_OPTIONS = [
  { value: RecipientMatchOption.PAID, label: 'Who was paid', description: 'ETH and token payments, including batches' },
  {
    value: RecipientMatchOption.CALLED,
    label: 'Address called',
    description: 'Only transactions sent directly to this address',
  },
]

const RECIPIENT_MATCH_INFO =
  'Most payments are found with "Who was paid". Use "Address called" to find interactions with a contract, like a swap or an app.'

const RecipientMatch = ({
  isTransfers,
  onChange,
}: {
  isTransfers: boolean
  onChange: (isTransfers: boolean) => void
}) => (
  <FieldSet>
    <FieldLegend variant="label">
      Match recipient by
      <InfoTooltip title={RECIPIENT_MATCH_INFO} className="size-4" data-testid="recipient-match-info" />
    </FieldLegend>
    <RadioGroup
      value={isTransfers ? RecipientMatchOption.PAID : RecipientMatchOption.CALLED}
      onValueChange={(value) => onChange(value === RecipientMatchOption.PAID)}
    >
      {RECIPIENT_MATCH_OPTIONS.map(({ value, label, description }) => (
        <Field key={value} orientation="horizontal">
          <RadioGroupItem value={value} id={`recipient-match-${value}`} aria-label={label} />
          <FieldContent>
            <FieldLabel htmlFor={`recipient-match-${value}`}>{label}</FieldLabel>
            <FieldDescription>{description}</FieldDescription>
          </FieldContent>
        </Field>
      ))}
    </RadioGroup>
  </FieldSet>
)

export default RecipientMatch
