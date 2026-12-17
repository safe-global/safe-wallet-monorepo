import { formatCurrency } from '@safe-global/utils/utils/formatNumber'
import { Typography } from '@safe-global/views/components/ui/typography'
import useCurrency from '@/hooks/useCurrency'

/** A raw fiat amount formatted in the current currency (see useCurrency). */
const FiatBalance = ({ value }: { value: string | number | undefined }) => {
  const currency = useCurrency()

  if (value === undefined || !currency) {
    return null
  }

  return <Typography variant="paragraph-small-medium">{formatCurrency(value, currency)}</Typography>
}

export default FiatBalance
