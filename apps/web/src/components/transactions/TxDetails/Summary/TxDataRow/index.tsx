import type { AddressInfo } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import type { ComponentProps, ReactElement } from 'react'
import { HexEncodedData } from '@/components/transactions/HexEncodedData'
import { Typography } from '@safe-global/views/components/ui/typography'
import { DataRow } from '@safe-global/views/components/common/Table/DataRow'
import NamedAddressInfo from '@/components/common/NamedAddressInfo'

export const TxDataRow = DataRow

type AddressValueProps = Pick<
  ComponentProps<typeof NamedAddressInfo>,
  'address' | 'name' | 'customAvatar' | 'showAvatar' | 'shortAddress' | 'wrapAddress' | 'hasExplorer'
>

export const AddressValue = (props: AddressValueProps): ReactElement => (
  <Typography variant="paragraph-small">
    <NamedAddressInfo {...props} avatarSize={20} showPrefix={false} highlight4bytes />
  </Typography>
)

export const generateDataRowValue = (
  value?: string,
  type?: 'hash' | 'rawData' | 'address' | 'bytes',
  hasExplorer?: boolean,
  addressInfo?: AddressInfo,
): ReactElement | null => {
  if (value == undefined) {
    return null
  }

  switch (type) {
    case 'hash':
    case 'address':
      return (
        <AddressValue
          address={value}
          name={addressInfo?.name}
          customAvatar={addressInfo?.logoUri}
          showAvatar={type === 'address'}
          shortAddress={type !== 'address'}
          hasExplorer={hasExplorer}
        />
      )
    case 'rawData':
    case 'bytes':
      return (
        <Typography variant="paragraph-small">
          <HexEncodedData highlightFirstBytes={false} limit={66} hexData={value} />
        </Typography>
      )
    default:
      return (
        <Typography variant="paragraph-small" className="break-all">
          {value}
        </Typography>
      )
  }
}
