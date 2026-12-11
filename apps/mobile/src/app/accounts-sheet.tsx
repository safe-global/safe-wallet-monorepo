import { AccountsSheetContainer } from '@/src/features/AccountsSheet'
import { useAppSelector } from '@/src/store/hooks'
import { selectActiveSafe } from '@/src/store/activeSafeSlice'

export const AccountsSheetScreen = () => {
  const activeSafe = useAppSelector(selectActiveSafe)

  // After the last Safe is deleted, this screen renders once more before the navigation reset
  // removes it. Its children need an active Safe, so render nothing in that render.
  if (!activeSafe) {
    return null
  }

  return <AccountsSheetContainer />
}

export default AccountsSheetScreen
