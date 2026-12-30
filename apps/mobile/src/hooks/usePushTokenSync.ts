import { useEffect } from 'react'
import { getMessaging, onTokenRefresh } from '@react-native-firebase/messaging'
import { syncPushToken } from '@/src/services/notifications/pushTokenSync'

export const usePushTokenSync = () => {
  useEffect(() => {
    syncPushToken()

    return onTokenRefresh(getMessaging(), () => {
      syncPushToken()
    })
  }, [])
}
