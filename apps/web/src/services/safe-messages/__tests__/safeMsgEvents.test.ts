describe('safeMsgEvents', () => {
  it.each([
    [true, 1],
    [false, 0],
  ])('logs every event to the console only in development (IS_DEV=%s)', async (isDev, logCount) => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => {})

    vi.resetModules()
    vi.doMock('@/config/constants', async () => ({ ...(await vi.importActual('@/config/constants')), IS_DEV: isDev }))
    const { safeMsgDispatch, SafeMsgEvent } = await import('../safeMsgEvents')
    safeMsgDispatch(SafeMsgEvent.UPDATED, { messageHash: '0x123' })

    expect(info).toHaveBeenCalledTimes(logCount)
    info.mockRestore()
  })
})
