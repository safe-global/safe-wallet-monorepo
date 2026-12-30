import type * as PendingSafeMessagesSliceModule from '@/store/pendingSafeMessagesSlice'
import { renderHook } from '@/tests/test-utils'
import { safeMsgDispatch, SafeMsgEvent } from '@/services/safe-messages/safeMsgEvents'
import { setPendingSafeMessage, clearPendingSafeMessage } from '@/store/pendingSafeMessagesSlice'
import useSafeMessagePendingStatuses from '../useSafeMessagePendingStatuses'

vi.mock('@/store/pendingSafeMessagesSlice', async () => {
  const original = await vi.importActual<typeof PendingSafeMessagesSliceModule>('@/store/pendingSafeMessagesSlice')
  return {
    ...original,
    setPendingSafeMessage: vi.fn(original.setPendingSafeMessage),
    clearPendingSafeMessage: vi.fn(original.clearPendingSafeMessage),
  }
})

describe('useSafeMessagePendingStatuses', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('should set a message as pending when it is created', () => {
    renderHook(() => useSafeMessagePendingStatuses())

    safeMsgDispatch(SafeMsgEvent.PROPOSE, { messageHash: '0x123' })

    expect(clearPendingSafeMessage).not.toHaveBeenCalled()
    expect(setPendingSafeMessage).toHaveBeenCalledWith('0x123')
  })

  it('should unset a message as pending when creation failed', () => {
    renderHook(() => useSafeMessagePendingStatuses())

    safeMsgDispatch(SafeMsgEvent.PROPOSE_FAILED, {
      messageHash: '0x456',
      error: Error(),
    })

    expect(clearPendingSafeMessage).toHaveBeenCalledWith('0x456')
    expect(setPendingSafeMessage).not.toHaveBeenCalled()
  })

  it('should set a message as pending when it is confirmed', () => {
    renderHook(() => useSafeMessagePendingStatuses())

    safeMsgDispatch(SafeMsgEvent.CONFIRM_PROPOSE, { messageHash: '0x789' })

    expect(clearPendingSafeMessage).not.toHaveBeenCalled()
    expect(setPendingSafeMessage).toHaveBeenCalledWith('0x789')
  })

  it('should unset a message as pending when confirmation failed', () => {
    renderHook(() => useSafeMessagePendingStatuses())

    safeMsgDispatch(SafeMsgEvent.CONFIRM_PROPOSE_FAILED, { messageHash: '0x012', error: Error() })

    expect(clearPendingSafeMessage).toHaveBeenCalledWith('0x012')
    expect(setPendingSafeMessage).not.toHaveBeenCalled()
  })

  it('should unset a message as pending when it was saved', () => {
    renderHook(() => useSafeMessagePendingStatuses())

    safeMsgDispatch(SafeMsgEvent.UPDATED, { messageHash: '0x345' })

    expect(clearPendingSafeMessage).toHaveBeenCalledWith('0x345')
    expect(setPendingSafeMessage).not.toHaveBeenCalled()
  })

  it('should unset a message as pending when it is fully confirmed', () => {
    renderHook(() => useSafeMessagePendingStatuses())

    safeMsgDispatch(SafeMsgEvent.SIGNATURE_PREPARED, { messageHash: '0x678', requestId: 'test-id', signature: '0x456' })

    expect(clearPendingSafeMessage).toHaveBeenCalledWith('0x678')
    expect(setPendingSafeMessage).not.toHaveBeenCalled()
  })
})
