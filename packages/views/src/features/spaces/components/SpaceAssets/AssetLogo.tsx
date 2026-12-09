import type { ReactElement } from 'react'
import TokenPlaceholder from '@safe-global/views/assets/images/common/token-placeholder.svg'
import { Avatar, AvatarFallback, AvatarImage } from '@safe-global/views/components/ui/avatar'

/** A token's logo, or the Safe Assets page's placeholder when it has none or it fails to load */
const AssetLogo = ({ src }: { src?: string | null }): ReactElement => (
  <Avatar size="sm">
    {src && <AvatarImage src={src} alt="" referrerPolicy="no-referrer" />}
    <AvatarFallback className="bg-transparent" data-testid="asset-logo-placeholder">
      <TokenPlaceholder aria-hidden="true" className="size-full" />
    </AvatarFallback>
  </Avatar>
)

export default AssetLogo
