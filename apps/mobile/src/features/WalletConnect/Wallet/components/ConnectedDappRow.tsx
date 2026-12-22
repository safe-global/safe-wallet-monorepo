import type React from 'react'
import { useCallback, useEffect, useRef } from 'react'
import { Pressable } from 'react-native'
import ReanimatedSwipeable, {
  SwipeDirection,
  type SwipeableMethods,
} from 'react-native-gesture-handler/ReanimatedSwipeable'
import { Text, View, XStack } from 'tamagui'
import type { SessionTypes } from '@walletconnect/types'
import { SafeFontIcon } from '@/src/components/SafeFontIcon'
import type { VerifyVariant } from '../utils/verifyStatus'
import { DappIcon } from './DappIcon'
import { VerifyStatusIcon } from './VerifyStatusIcon'
import { ConnectedDappContextMenu } from './ConnectedDappContextMenu'

interface Props {
  session: SessionTypes.Struct
  variant?: VerifyVariant
  /** Asks the screen to open the disconnect confirmation for this session. */
  onRequestDisconnect: (session: SessionTypes.Struct) => void
  /** Notifies the screen that this row starts to swipe open, so it can close the previous one. */
  onSwipeOpenStart?: (methods: SwipeableMethods) => void
  /** Notifies the screen that this row unmounts, so it can drop a reference to its swipeable. */
  onSwipeCleanup?: (methods: SwipeableMethods) => void
}

/** A connected-dApp card; the overflow menu and a left-swipe both route to a disconnect confirmation. */
export const ConnectedDappRow: React.FC<Props> = ({
  session,
  variant,
  onRequestDisconnect,
  onSwipeOpenStart,
  onSwipeCleanup,
}) => {
  const meta = session.peer.metadata
  const swipeRef = useRef<SwipeableMethods>(null)

  // Capture the handle at mount: the swipeable's ref is already detached when the cleanup runs.
  const onSwipeCleanupRef = useRef(onSwipeCleanup)
  onSwipeCleanupRef.current = onSwipeCleanup
  useEffect(() => {
    const methods = swipeRef.current
    return () => {
      if (methods) {
        onSwipeCleanupRef.current?.(methods)
      }
    }
  }, [])

  const requestDisconnect = useCallback(() => {
    swipeRef.current?.close()
    onRequestDisconnect(session)
  }, [onRequestDisconnect, session])

  const handleOpenStartDrag = useCallback(
    (direction: SwipeDirection) => {
      // Only a left drag reveals the trash (the sole, right-side action); the ref is always set
      // once the swipeable has mounted — the guard just narrows the type.
      if (direction === SwipeDirection.LEFT && swipeRef.current) {
        onSwipeOpenStart?.(swipeRef.current)
      }
    },
    [onSwipeOpenStart],
  )

  const renderTrash = useCallback(
    () => (
      <View justifyContent="center" paddingLeft="$3">
        <Pressable
          onPress={requestDisconnect}
          accessibilityLabel={`Disconnect ${meta.name}`}
          testID={`connected-dapp-trash-${session.topic}`}
        >
          <View
            width={40}
            height={40}
            borderRadius={200}
            backgroundColor="$errorBackground"
            alignItems="center"
            justifyContent="center"
          >
            <SafeFontIcon name="delete" size={20} color="$error" />
          </View>
        </Pressable>
      </View>
    ),
    [requestDisconnect, meta.name, session.topic],
  )

  return (
    <ReanimatedSwipeable
      ref={swipeRef}
      renderRightActions={renderTrash}
      overshootRight={false}
      onSwipeableOpenStartDrag={handleOpenStartDrag}
    >
      <XStack
        backgroundColor="$backgroundPaper"
        borderRadius="$2"
        padding="$3"
        gap="$3"
        alignItems="center"
        testID="connected-dapp-row"
      >
        <View width={40} height={40}>
          <DappIcon url={meta.icons?.[0]} size={40} />
          {variant ? (
            <View position="absolute" bottom={-8} right={-8}>
              <VerifyStatusIcon variant={variant} size={16} />
            </View>
          ) : null}
        </View>
        <Text flex={1} fontWeight="600" fontSize={14} numberOfLines={1}>
          {meta.name}
        </Text>
        <ConnectedDappContextMenu
          onDisconnect={requestDisconnect}
          testID={`connected-dapp-menu-${session.topic}`}
          accessibilityLabel={`Options for ${meta.name}`}
        >
          <SafeFontIcon name="options-horizontal" color="$colorSecondary" />
        </ConnectedDappContextMenu>
      </XStack>
    </ReanimatedSwipeable>
  )
}
