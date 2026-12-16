import type { ReactElement } from 'react'
import { Avatar, AvatarFallback, AvatarImage } from '@safe-global/views/components/ui/avatar'

const TOKEN_PLACEHOLDER = '/images/common/token-placeholder.svg'

/** A token's logo, or the Safe Assets page's placeholder when it has none or it fails to load */
const AssetLogo = ({ src }: { src?: string | null }): ReactElement => (
  <Avatar size="sm">
    {src && (
      // Base UI applies referrerPolicy only to its preloader, so the shown <img> needs it too
      <AvatarImage src={src} alt="" referrerPolicy="no-referrer" render={<img referrerPolicy="no-referrer" />} />
    )}
    <AvatarFallback className="bg-transparent" data-testid="asset-logo-placeholder">
      <img src={TOKEN_PLACEHOLDER} alt="" className="size-full" />
    </AvatarFallback>
  </Avatar>
)

export default AssetLogo
