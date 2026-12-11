import { useLocalSearchParams, useNavigation } from 'expo-router'
import { CommonActions } from 'expo-router/react-navigation'
import React, { useMemo } from 'react'
import { makeSafeId } from '@/src/utils/formatters'
import { useAppDispatch, useAppSelector } from '@/src/store/hooks'
import { selectAllChainsIds } from '@/src/store/chains'
import { useSafeOverviewsQuery } from '@/src/hooks/services/useSafeOverviewsQuery'
import { addSafe } from '@/src/store/safesSlice'
import { setActiveSafe } from '@/src/store/activeSafeSlice'
import { Address } from '@/src/types/address'
import { SafeOverview } from '@safe-global/store/gateway/AUTO_GENERATED/safes'
import { groupSigners } from '@/src/features/Signers/hooks/useSignersGroupService'
import { selectSigners } from '@/src/store/signersSlice'
import { SignerSection } from '@/src/features/Signers/components/SignersList/SignersList'
import { extractSignersFromSafes } from '@/src/features/ImportReadOnly/helpers/safes'
import { AddSignersFormView } from '@/src/features/ImportReadOnly/components/AddSignersFormView'
import { upsertContact } from '@/src/store/addressBookSlice'
import { selectCurrency } from '@/src/store/settingsSlice'
import { clearPendingSafe } from '@/src/store/signerImportFlowSlice'

export const AddSignersFormContainer = () => {
  const params = useLocalSearchParams<{ safeAddress: string; safeName: string }>()
  const navigation = useNavigation()
  const dispatch = useAppDispatch()
  const chainIds = useAppSelector(selectAllChainsIds)
  const appSigners = useAppSelector(selectSigners)
  const currency = useAppSelector(selectCurrency)
  const { currentData, isFetching } = useSafeOverviewsQuery({
    safes: chainIds.map((chainId: string) => makeSafeId(chainId, params.safeAddress)),
    currency,
    trusted: true,
    excludeSpam: true,
  })

  const signers = extractSignersFromSafes(currentData || [])
  const signersGroupedBySection = useMemo(() => groupSigners(Object.values(signers), appSigners), [signers, appSigners])

  const signersSections = Object.keys(signersGroupedBySection)
    .map((group) => {
      return signersGroupedBySection[group].data.length ? signersGroupedBySection[group] : null
    })
    .filter(Boolean) as SignerSection[]

  const handlePress = () => {
    if (!currentData) {
      return
    }
    const deployedChainIds = currentData.map((s) => s.chainId)
    dispatch(upsertContact({ value: params.safeAddress, name: params.safeName, chainIds: deployedChainIds }))
    const info = currentData.reduce<Record<string, SafeOverview>>((acc, safe) => {
      acc[safe.chainId] = safe
      return acc
    }, {})
    dispatch(addSafe({ address: currentData[0].address.value as Address, info }))
    dispatch(
      setActiveSafe({
        address: currentData[0].address.value as Address,
        chainId: currentData[0].chainId,
      }),
    )
    dispatch(clearPendingSafe())

    navigation.dispatch(
      CommonActions.reset({
        routes: [{ key: '(tabs)', name: '(tabs)' }],
      }),
    )
  }

  return (
    <AddSignersFormView
      isFetching={isFetching}
      signersGroupedBySection={signersGroupedBySection}
      signersSections={signersSections}
      onPress={handlePress}
    />
  )
}
