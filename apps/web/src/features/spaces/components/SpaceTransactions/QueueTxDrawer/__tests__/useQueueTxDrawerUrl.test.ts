import { createElement, type ReactNode } from 'react'
import { RouterContext } from 'next/dist/shared/lib/router-context.shared-runtime'
import type { NextRouter } from 'next/router'
import { act, renderHook } from '@/tests/test-utils'
import { useQueueTxDrawerUrl } from '../hooks/useQueueTxDrawerUrl'

describe('useQueueTxDrawerUrl', () => {
  const pathname = '/spaces/transactions'

  it('reads the open transaction from the tx param', () => {
    const { result } = renderHook(() => useQueueTxDrawerUrl(), {
      routerProps: { pathname, query: { spaceId: '5', tx: 'tx1' } },
    })

    expect(result.current.txId).toBe('tx1')
  })

  it('opens a transaction keeping the rest of the query', () => {
    const replace = jest.fn()
    const { result } = renderHook(() => useQueueTxDrawerUrl(), {
      routerProps: { pathname, query: { spaceId: '5', filter: 'mine' }, replace },
    })

    act(() => result.current.openTx('tx2'))

    expect(replace).toHaveBeenCalledWith({ pathname, query: { spaceId: '5', filter: 'mine', tx: 'tx2' } }, undefined, {
      shallow: true,
      scroll: false,
    })
  })

  it('closes by removing only the tx param', () => {
    const replace = jest.fn()
    const { result } = renderHook(() => useQueueTxDrawerUrl(), {
      routerProps: { pathname, query: { spaceId: '5', tx: 'tx1' }, replace },
    })

    act(() => result.current.closeTx())

    expect(replace).toHaveBeenCalledWith({ pathname, query: { spaceId: '5' } }, undefined, {
      shallow: true,
      scroll: false,
    })
  })

  it('treats an empty or repeated param as closed', () => {
    const { result } = renderHook(() => useQueueTxDrawerUrl(), {
      routerProps: { pathname, query: { tx: ['a', 'b'] } },
    })

    expect(result.current.txId).toBeUndefined()
  })

  it('keeps openTx and closeTx the same when the router changes, and reads the latest query', () => {
    const replace = jest.fn()
    let router = { pathname, query: { spaceId: '5' }, replace } as unknown as NextRouter
    const wrapper = ({ children }: { children: ReactNode }) =>
      createElement(RouterContext.Provider, { value: router }, children)
    const { result, rerender } = renderHook(() => useQueueTxDrawerUrl(), { wrapper })
    const { openTx, closeTx } = result.current

    router = { pathname, query: { spaceId: '5', tx: 'tx1' }, replace } as unknown as NextRouter
    rerender()
    act(() => result.current.openTx('tx2'))

    expect(result.current.openTx).toBe(openTx)
    expect(result.current.closeTx).toBe(closeTx)
    expect(result.current.txId).toBe('tx1')
    expect(replace).toHaveBeenCalledWith({ pathname, query: { spaceId: '5', tx: 'tx2' } }, undefined, {
      shallow: true,
      scroll: false,
    })
  })
})
