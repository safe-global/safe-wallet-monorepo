import type { PayloadAction } from '@reduxjs/toolkit'
import { createSlice } from '@reduxjs/toolkit'
import type { RootState } from '.'

export interface NotificationsSliceItem {
  isDeviceNotificationsEnabled: boolean
  isAppNotificationsEnabled: boolean
  fcmToken: string | null
  /** Missing in state that was persisted before this field existed, and until the first sync. */
  registeredFcmToken?: string
  remoteMessages: string[]
  promptAttempts: number
  lastTimePromptAttempted: number | null
}

const initialState: NotificationsSliceItem = {
  isDeviceNotificationsEnabled: false,
  isAppNotificationsEnabled: false,
  fcmToken: null,
  remoteMessages: [],
  promptAttempts: 0,
  lastTimePromptAttempted: null,
}

const notificationsSlice = createSlice({
  name: 'notifications',
  initialState,
  reducers: {
    toggleAppNotifications: (state, action) => {
      state.isAppNotificationsEnabled = action.payload
    },
    toggleDeviceNotifications: (state, action) => {
      state.isDeviceNotificationsEnabled = action.payload
    },
    savePushToken: (state, action) => {
      state.fcmToken = action.payload
    },
    saveRegisteredPushToken: (state, action: PayloadAction<string>) => {
      state.registeredFcmToken = action.payload
    },
    updateRemoteMessages: (state, action) => {
      state.remoteMessages = action.payload
    },
    updatePromptAttempts: (state, action) => {
      if (action.payload === 0) {
        state.promptAttempts = 0
      }
      state.promptAttempts += 1
    },
    updateLastTimePromptAttempted: (state, action) => {
      state.lastTimePromptAttempted = action.payload
    },
  },
})

export const {
  toggleAppNotifications,
  toggleDeviceNotifications,
  savePushToken,
  saveRegisteredPushToken,
  updateRemoteMessages,
  updatePromptAttempts,
  updateLastTimePromptAttempted,
} = notificationsSlice.actions

export const selectAppNotificationStatus = (state: RootState) => state.notifications.isAppNotificationsEnabled
export const selectDeviceNotificationStatus = (state: RootState) => state.notifications.isDeviceNotificationsEnabled
export const selectFCMToken = (state: RootState) => state.notifications.fcmToken
export const selectRegisteredFCMToken = (state: RootState) => state.notifications.registeredFcmToken
export const selectRemoteMessages = (state: RootState) => state.notifications.remoteMessages
export const selectPromptAttempts = (state: RootState) => state.notifications.promptAttempts
export const selectLastTimePromptAttempted = (state: RootState) => state.notifications.lastTimePromptAttempted

export default notificationsSlice.reducer
