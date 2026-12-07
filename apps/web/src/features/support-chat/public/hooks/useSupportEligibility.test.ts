import { http, HttpResponse } from 'msw'
import { server } from '@/tests/server'
import { renderHook, waitFor } from '@/tests/test-utils'
import { GATEWAY_URL } from '@/config/gateway'
import { useSupportEligibility } from './useSupportEligibility'
import { useAuthGetMeV1Query } from '@safe-global/store/gateway/AUTO_GENERATED/auth'
import { isAuthenticated } from '@/store/authSlice'

jest.mock('@/store/authSlice', () => ({ ...jest.requireActual('@/store/authSlice'), isAuthenticated: jest.fn() }))
jest.mock('@safe-global/store/gateway/AUTO_GENERATED/auth', () => ({
  ...jest.requireActual('@safe-global/store/gateway/AUTO_GENERATED/auth'),
  useAuthGetMeV1Query: jest.fn(),
}))

it('reads eligibility when opened, without minting a support token, and clears it on logout', async () => {
  const read = jest.fn(() => HttpResponse.json({ supportEligible: true }))
  const mint = jest.fn(() => new HttpResponse(null, { status: 500 }))
  server.use(
    http.get(`${GATEWAY_URL}/v1/support/eligibility`, read),
    http.post(`${GATEWAY_URL}/v1/support/session`, mint),
  )
  jest.mocked(isAuthenticated).mockReturnValue(true)
  jest
    .mocked(useAuthGetMeV1Query)
    .mockReturnValue({ currentData: { id: '1', authMethod: 'oidc' }, isError: false, refetch: jest.fn() })
  const { result, rerender } = renderHook(({ open }) => useSupportEligibility(open), { initialProps: { open: false } })
  expect(result.current).toBeUndefined()
  expect(read).not.toHaveBeenCalled()
  rerender({ open: true })
  await waitFor(() => expect(result.current).toBe(true))
  expect(read).toHaveBeenCalledTimes(1)
  expect(mint).not.toHaveBeenCalled()
  jest.mocked(isAuthenticated).mockReturnValue(false)
  rerender({ open: true })
  expect(result.current).toBeUndefined()
})
