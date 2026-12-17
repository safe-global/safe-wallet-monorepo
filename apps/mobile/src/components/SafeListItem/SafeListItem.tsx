import type React from 'react'
import { Container } from '../Container'
import type { ThemeName, ViewProps, YStackProps } from 'tamagui'
import { Text, Theme, View } from 'tamagui'
import type { IconProps } from '../SafeFontIcon/SafeFontIcon'
import { SafeFontIcon } from '../SafeFontIcon/SafeFontIcon'
import { isMultisigExecutionInfo } from '@/src/utils/transaction-guards'
import type { Transaction } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import { Tag } from '../Tag'
import { TransactionProcessingState } from '../TransactionProcessingState'

export interface SafeListItemProps {
  type?: string
  label: string | React.ReactNode
  icon?: IconProps['name']
  children?: React.ReactNode
  rightNode?: React.ReactNode
  leftNode?: React.ReactNode
  bordered?: boolean
  transparent?: boolean
  spaced?: boolean
  inQueue?: boolean
  executionInfo?: Transaction['executionInfo']
  themeName?: ThemeName
  onPress?: () => void
  tag?: string
  paddingVertical?: YStackProps['paddingVertical']
  bottomContent?: React.ReactNode
  pressStyle?: ViewProps['pressStyle']
  txId?: string
  testID?: string
}

export function SafeListItem({
  type,
  leftNode,
  icon,
  bordered,
  spaced,
  label,
  transparent,
  rightNode,
  children,
  inQueue,
  executionInfo,
  themeName,
  onPress,
  tag,
  paddingVertical = '$4',
  bottomContent,
  pressStyle,
  txId,
  testID,
}: SafeListItemProps) {
  // TODO: Replace this with proposedByDelegate once EN-149 is implemented
  const isProposedTx = isMultisigExecutionInfo(executionInfo) ? executionInfo.confirmationsSubmitted === 0 : false

  return (
    <Container
      spaced={spaced}
      bordered={bordered}
      gap={12}
      onPress={onPress}
      transparent={transparent}
      themeName={themeName}
      alignItems="flex-start"
      flexWrap="wrap"
      flexDirection="column"
      justifyContent="flex-start"
      paddingVertical={paddingVertical}
      testID={testID}
      collapsable={false}
      // If just set pressStyle to undefined, then the onPress doesn't work, that's why we need this hack
      {...(pressStyle ? { pressStyle } : {})}
    >
      <View flexDirection="row" width="100%" alignItems="center" justifyContent="space-between" gap={8}>
        <View flexDirection="row" maxWidth={rightNode ? '55%' : '100%'} alignItems="center" gap={12}>
          {leftNode}

          <View>
            {type && (
              <View flexDirection="row" alignItems="center" gap={4}>
                {icon && (
                  <SafeFontIcon testID={`safe-list-${icon}-icon`} name={icon} size={10} color="$colorSecondary" />
                )}
                <Text fontSize="$2" lineHeight={20} color="$colorSecondary" numberOfLines={1} ellipsizeMode="tail">
                  {type}
                </Text>
              </View>
            )}

            {typeof label === 'string' ? (
              <Text
                fontSize="$4"
                lineHeight={20}
                ellipsizeMode="tail"
                numberOfLines={1}
                fontWeight={600}
                letterSpacing={-0.01}
              >
                {label}
              </Text>
            ) : (
              label
            )}
          </View>
          {tag && <Tag>{tag}</Tag>}
        </View>

        {inQueue && executionInfo && isMultisigExecutionInfo(executionInfo) && txId ? (
          <View alignItems="center" flexDirection="row" gap="$2">
            <TransactionProcessingState txId={txId} executionInfo={executionInfo} isProposedTx={isProposedTx} />

            <SafeFontIcon name="chevron-right" size={16} />
          </View>
        ) : rightNode ? (
          <View flexShrink={1} alignItems="flex-end">
            {rightNode}
          </View>
        ) : null}
      </View>

      {bottomContent && (
        <View width="100%" marginTop="$3">
          {bottomContent}
        </View>
      )}

      {children}
    </Container>
  )
}

SafeListItem.Header = function Header({ title }: { title: string }) {
  return (
    <Theme name="safe_list">
      <View paddingVertical="$4" backgroundColor="$backgroundSheet">
        <Text fontWeight={500} color="$colorSecondary">
          {title}
        </Text>
      </View>
    </Theme>
  )
}
