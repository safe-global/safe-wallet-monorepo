import { router } from 'expo-router'
import { resetNavigation, type ResettableNavigation } from './resetNavigation'

/**
 * Navigate back to the confirm-transaction screen, cleaning up stale
 * send-flow screens when present. If the navigation stack contains
 * the (send) group, we reset to [(tabs), confirm-transaction] so
 * that "back" goes to the dashboard instead of the completed send form.
 */
export function dismissToConfirmTransaction(navigation: ResettableNavigation, txId: string) {
  const state = navigation.getState()
  const hasSendFlow = state?.routes.some((r) => r.name === '(send)') ?? false

  if (hasSendFlow) {
    resetNavigation(navigation, [{ name: '(tabs)' }, { name: 'confirm-transaction', params: { txId } }])
  } else {
    router.dismissTo({
      pathname: '/confirm-transaction',
      params: { txId },
    })
  }
}
