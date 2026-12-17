import type { ReactElement } from 'react'
import StatusAlert from '@safe-global/views/components/common/StatusAlert'
import { Link } from '@safe-global/views/components/ui/link'
import {
  BLOCKED_BANNER_TITLE,
  PARTIALLY_BLOCKED_BANNER_TITLE,
  PARTIALLY_BLOCKED_LINE,
  VIEW_ALLOWLIST_LABEL,
  allowlistBlocksLine,
} from '../../messages'

export type AllowlistBlockBannerProps = {
  /** Every token of the spending limit is blocked, so it can't be used at all. */
  blocksAll: boolean
  /** The blocked tokens, joined for reading: `USDC and DAI`. */
  tokens: string
  /** Opens the panel of the allowlist that blocks them. */
  onOpenAllowlist?: () => void
}

/** What the recipient allowlist on the Safe blocks of this spending limit, with a link to that allowlist. */
const AllowlistBlockBanner = ({ blocksAll, tokens, onOpenAllowlist }: AllowlistBlockBannerProps): ReactElement => (
  <StatusAlert
    tone={blocksAll ? 'error' : 'warning'}
    title={blocksAll ? BLOCKED_BANNER_TITLE : PARTIALLY_BLOCKED_BANNER_TITLE}
    description={
      <>
        {allowlistBlocksLine(tokens)}
        {!blocksAll && ` ${PARTIALLY_BLOCKED_LINE}`}
        {onOpenAllowlist && (
          <>
            {' '}
            <Link
              render={<button type="button" />}
              variant="inherit"
              className="cursor-pointer underline"
              onClick={onOpenAllowlist}
              data-testid="spending-limit-open-allowlist"
            >
              {VIEW_ALLOWLIST_LABEL}
            </Link>
          </>
        )}
      </>
    }
    data-testid="spending-limit-allowlist-block"
  />
)

export default AllowlistBlockBanner
