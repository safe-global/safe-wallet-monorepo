import type { ReactElement, ReactNode } from 'react'
import { Card } from '@safe-global/views/components/ui/card'
import { Typography } from '@safe-global/views/components/ui/typography'
import ShortAddress from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/ShortAddress'
import { cn } from '@safe-global/views/utils/cn'

type TokenRecipientsIslandProps = {
  icon: ReactNode
  symbol: string
  /** The token's contract, shown short beside the symbol. */
  address?: string
  /** The token's contract as the app renders it, under the symbol in place of the short address. */
  addressValue?: ReactNode
  shortAddressValue?: ReactNode
  /** What a change does to the token, beside it. */
  badge?: ReactNode
  isRemoved?: boolean
  /** The recipients the token can be sent to, one `IslandRecipient` each. */
  children: ReactNode
}

type TokenLabelProps = Pick<
  TokenRecipientsIslandProps,
  'symbol' | 'address' | 'addressValue' | 'shortAddressValue' | 'isRemoved'
>

const TokenLabel = ({ symbol, address, addressValue, shortAddressValue, isRemoved }: TokenLabelProps): ReactElement => (
  <span className="flex min-w-0 flex-1 flex-col">
    <span className="flex min-w-0 items-center gap-2">
      <Typography
        as="span"
        variant="paragraph-small-medium"
        className={cn('truncate', isRemoved && 'text-muted-foreground line-through')}
        data-testid="allowlist-token-symbol"
      >
        {symbol}
      </Typography>
      {address && !addressValue && <ShortAddress address={address} />}
    </span>
    {shortAddressValue && (
      <span className={cn('flex min-w-0', isRemoved && 'line-through')} data-testid="allowlist-token-short-address">
        {shortAddressValue}
      </span>
    )}
    {addressValue && (
      <span className="block min-w-0" data-testid="allowlist-token-address">
        {addressValue}
      </span>
    )}
  </span>
)

/** One token of an allowlist with its recipients, as the spending limit panel has one card per spender. */
const TokenRecipientsIsland = ({
  icon,
  symbol,
  address,
  addressValue,
  shortAddressValue,
  badge,
  isRemoved = false,
  children,
}: TokenRecipientsIslandProps): ReactElement => (
  <Card variant="muted" size="none" radius="lg" data-testid="allowlist-token-island">
    <div className="flex flex-col gap-4 p-3">
      <div className="flex items-center justify-between gap-2" data-testid="allowlist-token">
        <span className="flex min-w-0 flex-1 items-center gap-2">
          <span className={cn('flex shrink-0', isRemoved && 'opacity-50')}>{icon}</span>
          <TokenLabel
            symbol={symbol}
            address={address}
            addressValue={addressValue}
            shortAddressValue={shortAddressValue}
            isRemoved={isRemoved}
          />
        </span>
        {badge}
      </div>

      <ul className="flex flex-col gap-3">{children}</ul>
    </div>
  </Card>
)

type IslandRecipientProps = {
  /** The recipient's name from the address book, its address and a copy button. */
  children: ReactNode
  badge?: ReactNode
  isRemoved?: boolean
}

export const IslandRecipient = ({ children, badge, isRemoved = false }: IslandRecipientProps): ReactElement => (
  <li className="flex items-center justify-between gap-2" data-testid="allowlist-recipient">
    <div className={cn('min-w-0 flex-1', isRemoved && 'text-muted-foreground line-through')}>{children}</div>
    {badge}
  </li>
)

export default TokenRecipientsIsland
