import { Typography } from '@safe-global/views/components/ui/typography'
import { useHiddenTokenCounts } from '@/hooks/useHiddenTokenCounts'

interface HiddenTokensInfoProps {
  onOpenManageTokens?: () => void
}

export const HiddenTokensInfo = ({ onOpenManageTokens }: HiddenTokensInfoProps) => {
  const { hiddenByTokenList, hiddenByDustFilter } = useHiddenTokenCounts()

  const parts: string[] = []

  if (hiddenByDustFilter > 0) {
    parts.push(`${hiddenByDustFilter} small balance${hiddenByDustFilter !== 1 ? 's' : ''}`)
  }

  if (hiddenByTokenList > 0) {
    parts.push(`${hiddenByTokenList} token${hiddenByTokenList !== 1 ? 's' : ''} hidden`)
  }

  if (parts.length === 0) {
    return null
  }

  return (
    <Typography color="subtle" variant="paragraph-mini" className="text-[14px]">
      {parts.join(' and ')}.{' '}
      <Typography
        color="supporting"
        variant="paragraph-mini"
        onClick={onOpenManageTokens}
        className="cursor-pointer text-[14px] underline"
      >
        Manage Tokens
      </Typography>
    </Typography>
  )
}
