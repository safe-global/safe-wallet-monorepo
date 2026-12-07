import type { listenerMiddlewareInstance } from '@/store/index'
import { cgwApi as workspaceNotesApi } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import { Errors, logError } from '@/services/exceptions'

export const workspaceNotesListener = (listenerMiddleware: typeof listenerMiddlewareInstance) => {
  const rejected = workspaceNotesApi?.endpoints?.spaceTransactionsGetNotesV1?.matchRejected
  // Tests that mock the store module leave no endpoints to watch.
  if (!rejected) return

  listenerMiddleware.startListening({
    matcher: rejected,
    effect: (action) => {
      if (action.meta.condition || action.meta.aborted) return
      logError(Errors._825, action.payload ?? action.error)
    },
  })
}
