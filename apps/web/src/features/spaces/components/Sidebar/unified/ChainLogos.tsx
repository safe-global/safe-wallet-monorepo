import type { ReactElement } from 'react'
import { Avatar, AvatarFallback, AvatarImage } from '@safe-global/views/components/ui/avatar'

/** Overlapping network logos, as the DES-201 tables show them. */
export const ChainLogos = ({ chainIds }: { chainIds: string[] }): ReactElement => (
  <span className="flex shrink-0 -space-x-1">
    {chainIds.map((id) => (
      <Avatar key={id} size="xs" className="size-4 ring-2 ring-card">
        <AvatarImage src={`https://safe-transaction-assets.safe.global/chains/${id}/chain_logo.png`} alt="" />
        <AvatarFallback className="text-[9px]">{id[0]}</AvatarFallback>
      </Avatar>
    ))}
  </span>
)
