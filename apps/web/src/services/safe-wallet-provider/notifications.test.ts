import type { Mock } from 'vitest'
import { showNotification } from './notifications'

describe('showNotification', () => {
  beforeEach(() => {
    vi.resetAllMocks()

    Object.defineProperty(global, 'Notification', {
      value: vi.fn(),
      configurable: true,
    })

    Object.assign(global.Notification, {
      permission: 'default',
    })

    vi.spyOn(window, 'focus')
    vi.spyOn(document, 'hasFocus')
  })

  it('should create a notification with the given title and options', () => {
    Object.assign(global.Notification, {
      permission: 'granted',
    })
    ;(document.hasFocus as Mock).mockReturnValue(false)

    const title = 'Test Notification'
    const options = { body: 'Test Body' }

    showNotification(title, options)

    expect(global.Notification).toHaveBeenCalledWith(title, {
      icon: '/images/safe-logo-green.png',
      ...options,
    })
  })

  it('should not create a notification if permission is not granted', () => {
    Object.assign(global.Notification, {
      permission: 'denied',
    })
    ;(document.hasFocus as Mock).mockReturnValue(false)

    showNotification('Test Notification')

    expect(global.Notification).not.toHaveBeenCalled()
  })

  it('should not create a notification if the document has focus', () => {
    Object.assign(global.Notification, {
      permission: 'granted',
    })
    ;(document.hasFocus as Mock).mockReturnValue(true)

    showNotification('Test Notification')

    expect(global.Notification).not.toHaveBeenCalled()
  })

  it('should focus the window and close the notification when clicked', () => {
    Object.assign(global.Notification, {
      permission: 'granted',
      close: vi.fn(),
    })
    ;(document.hasFocus as Mock).mockReturnValue(false)

    showNotification('Test Notification')

    const notification = (global.Notification as unknown as Mock).mock.instances[0] as {
      close: Mock
      onclick: () => void
    }

    notification.close = vi.fn()

    notification.onclick()

    expect(window.focus).toHaveBeenCalled()
    expect(notification.close).toHaveBeenCalledTimes(1)
  })

  it('should close the notification after 5 seconds', () => {
    vi.useFakeTimers({ shouldAdvanceTime: false })
    vi.spyOn(global, 'setTimeout')

    Object.assign(global.Notification, {
      permission: 'granted',
    })
    ;(document.hasFocus as Mock).mockReturnValue(false)

    showNotification('Test Notification')

    const notification = (global.Notification as unknown as Mock).mock.instances[0] as {
      close: Mock
      onclick: () => void
    }
    notification.close = vi.fn()

    expect(setTimeout).toHaveBeenCalledWith(expect.any(Function), 5000)

    vi.runAllTimers()

    expect(window.focus).not.toHaveBeenCalled()
    expect(notification.close).toHaveBeenCalledTimes(1)
  })
})
