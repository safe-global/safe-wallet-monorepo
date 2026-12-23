import NamedAddressInfo from '@/components/common/NamedAddressInfo'
import type { AddressInfo } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'

type RecipientAddressProps = {
  recipient: AddressInfo | string
  chainId?: string
}

export const RecipientAddress = ({ recipient, chainId }: RecipientAddressProps) => {
  const details: AddressInfo = typeof recipient === 'string' ? { value: recipient } : recipient

  return (
    <NamedAddressInfo
      address={details.value}
      name={details.name}
      customAvatar={details.logoUri}
      noContractName={typeof recipient !== 'string'}
      chainId={chainId}
      shortAddress={false}
      wrapAddress
      showPrefix={false}
      showCopyButton
      hasExplorer
    />
  )
}
