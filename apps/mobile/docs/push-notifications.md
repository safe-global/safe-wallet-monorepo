# Push Notifications

The app receives push notifications through Firebase Cloud Messaging (`FCMService`) and displays them with Notifee (`NotificationService`).

## Subscription rules

- The app prompts for notifications when the user adds the first Safe. A later Safe follows the global notification setting.
- A Safe with a delegate key subscribes as owner. A Safe without one subscribes as observer, and changes to owner when a delegate key is added.
- The global toggle subscribes or unsubscribes every Safe.
- A new push token registers every subscribed Safe again.
- The gateway takes the signer from the login cookie, which all calls share. Run each login or logout and the request that follows it in one `withSignerSession`.

```mermaid
stateDiagram
  direction TB
  state SafeAdded {
    direction TB
    [*] --> FirstSafe
    [*] --> AdditionalSafe
    FirstSafe --> Prompted:Show push notif prompt
    Prompted --> PromptAccepted:Accept
    Prompted --> PromptDismissed:Dismiss / Close window
    PromptAccepted --> HasDelegateKey
    PromptDismissed --> Unsubscribed
    AdditionalSafe --> CheckNotifSetting
    CheckNotifSetting --> Unsubscribed:Notifications OFF
    CheckNotifSetting --> HasDelegateKey:Notifications ON
    HasDelegateKey --> SubscribedOwner:Has delegate key
    HasDelegateKey --> SubscribedObserver:No delegate key
    SubscribedObserver --> SubscribedOwner:Delegate key added later
    GlobalNotifications --> GlobalNotifOn:Global Toggle ON
    GlobalNotifOn --> IterateSafes
    IterateSafes --> HasDelegateKey
    IterateSafes --> SubscribedObserver
    GlobalNotifications --> GlobalNotifOff:Global Toggle OFF
    GlobalNotifOff --> AllUnsubscribed:Unsubscribe all Safes
[*]    FirstSafe
    AdditionalSafe
    Prompted
    PromptAccepted
    PromptDismissed
    HasDelegateKey
    Unsubscribed
    CheckNotifSetting
    SubscribedOwner
    SubscribedObserver
    GlobalNotifications
    GlobalNotifOn
    IterateSafes
    GlobalNotifOff
    AllUnsubscribed
  }
  [*] --> NoSafe
  NoSafe --> SafeAdded:Add Safe
  Unsubscribed --> SettingsToggledOn:Settings > Notifications ON
  SettingsToggledOn --> HasDelegateKey
  SubscribedOwner --> NotificationsDisabled:User toggles OFF
  SubscribedObserver --> NotificationsDisabled:User toggles OFF
  NotificationsDisabled --> SettingsToggledOn:User toggles ON
  [*] --> GlobalNotifications
  AllUnsubscribed --> NotificationsDisabled
```

## Platform traps

- **iOS:** the Notification Service Extension (`NotificationService.swift`) intercepts the payload while the app is in the background and rewrites the title and body from data stored by `startNotificationExtensionSync`. The background handlers do not run on iOS, because the extension intercepts the notification first.
- **Android:** no extension. The background handlers run in headless mode when the app is in the background or quit.
