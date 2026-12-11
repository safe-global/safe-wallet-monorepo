import { sameAddress } from '@safe-global/utils/utils/addresses'
import { getOfficialMultiSendCallOnlyAddresses } from '../../services/firstSetupDefaults'

export const isOfficialMultiSendCallOnly = (chainId: string, address: string): boolean =>
  getOfficialMultiSendCallOnlyAddresses(chainId).some((official) => sameAddress(official, address))
