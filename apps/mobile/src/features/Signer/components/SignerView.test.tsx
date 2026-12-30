import type React from 'react'
import { render, screen, fireEvent } from '@/src/tests/test-utils'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { faker } from '@faker-js/faker'
import { SignerView } from './SignerView'
import { formSchema } from '@/src/features/Signer/schema'
import type { FormValues } from '@/src/features/Signer/types'

const mockUseWalletConnectStatus = vi.fn()

vi.mock('@/src/features/WalletConnect/Signer/hooks/useWalletConnectStatus', () => ({
  useWalletConnectStatus: (...args: unknown[]) => mockUseWalletConnectStatus(...args),
}))

vi.mock('@/src/features/WalletConnect/Signer/components/WalletConnectBadge', () => ({
  WalletConnectBadge: () => null,
}))

vi.mock('@/src/components/SignerTypeBadge', () => ({
  SignerTypeBadge: () => null,
}))

const signerAddress = faker.finance.ethereumAddress()

function SignerViewWithForm(
  props: Omit<React.ComponentProps<typeof SignerView>, 'control' | 'errors' | 'dirtyFields'>,
) {
  const {
    control,
    formState: { errors, dirtyFields },
  } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: { name: props.name },
  })

  return <SignerView {...props} control={control} errors={errors} dirtyFields={dirtyFields} />
}

const defaultProps = {
  signerAddress,
  onPressExplorer: vi.fn(),
  onPressEdit: vi.fn(),
  editMode: false,
  name: 'Test Signer',
  hasPrivateKey: false,
  isLedgerSigner: false,
  isWcSigner: false,
}

describe('SignerView WalletConnect interactions', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockUseWalletConnectStatus.mockReturnValue(false)
  })

  it('shows reconnect and remove buttons for disconnected WC signer', () => {
    const onReconnectWallet = vi.fn()
    const onRemoveWcSigner = vi.fn()
    mockUseWalletConnectStatus.mockReturnValue(false)

    render(
      <SignerViewWithForm
        {...defaultProps}
        isWcSigner={true}
        onReconnectWallet={onReconnectWallet}
        onRemoveWcSigner={onRemoveWcSigner}
      />,
    )

    expect(screen.getByTestId('reconnect-wallet-button')).toBeOnTheScreen()
    expect(screen.getByTestId('remove-wc-signer-button')).toBeOnTheScreen()
  })

  it('hides reconnect button when WC signer is connected', () => {
    const onReconnectWallet = vi.fn()
    const onRemoveWcSigner = vi.fn()
    mockUseWalletConnectStatus.mockReturnValue(true)

    render(
      <SignerViewWithForm
        {...defaultProps}
        isWcSigner={true}
        onReconnectWallet={onReconnectWallet}
        onRemoveWcSigner={onRemoveWcSigner}
      />,
    )

    expect(screen.queryByTestId('reconnect-wallet-button')).not.toBeOnTheScreen()
    expect(screen.getByTestId('remove-wc-signer-button')).toBeOnTheScreen()
  })

  it('calls onReconnectWallet when reconnect button is pressed', () => {
    const onReconnectWallet = vi.fn()
    mockUseWalletConnectStatus.mockReturnValue(false)

    render(
      <SignerViewWithForm
        {...defaultProps}
        isWcSigner={true}
        onReconnectWallet={onReconnectWallet}
        onRemoveWcSigner={vi.fn()}
      />,
    )

    fireEvent.press(screen.getByTestId('reconnect-wallet-button'))
    expect(onReconnectWallet).toHaveBeenCalledTimes(1)
  })

  it('calls onRemoveWcSigner when remove button is pressed', () => {
    const onRemoveWcSigner = vi.fn()
    mockUseWalletConnectStatus.mockReturnValue(false)

    render(
      <SignerViewWithForm
        {...defaultProps}
        isWcSigner={true}
        onReconnectWallet={vi.fn()}
        onRemoveWcSigner={onRemoveWcSigner}
      />,
    )

    fireEvent.press(screen.getByTestId('remove-wc-signer-button'))
    expect(onRemoveWcSigner).toHaveBeenCalledTimes(1)
  })

  it('does not show WC buttons for non-WC signer', () => {
    render(<SignerViewWithForm {...defaultProps} isWcSigner={false} />)

    expect(screen.queryByTestId('reconnect-wallet-button')).not.toBeOnTheScreen()
    expect(screen.queryByTestId('remove-wc-signer-button')).not.toBeOnTheScreen()
  })
})
