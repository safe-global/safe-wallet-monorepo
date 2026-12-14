import React from 'react'
import { renderWithStore, createTestStore } from '@/src/tests/test-utils'
import { ConnectionPermissionsPanel } from '../ConnectionPermissionsPanel'
import type { VerifyVariant } from '../../utils/verifyStatus'

const bannerBackground = (variant: VerifyVariant) => {
  const { getByTestId } = renderWithStore(<ConnectionPermissionsPanel variant={variant} />, createTestStore())
  const style = getByTestId('wc-permissions-banner').props.style
  const flat = Array.isArray(style) ? Object.assign({}, ...style.flat(Infinity).filter(Boolean)) : style
  return flat.backgroundColor
}

describe('ConnectionPermissionsPanel', () => {
  it('shows the verified banner and hides the trust warning when verified', () => {
    const { getByText, queryByText } = renderWithStore(
      <ConnectionPermissionsPanel variant="verified" />,
      createTestStore(),
    )
    expect(getByText('This domain has been verified.')).toBeTruthy()
    expect(queryByText('Only continue if you trust the source.')).toBeNull()
  })

  it('shows the unverified banner and the trust warning', () => {
    const { getByText } = renderWithStore(<ConnectionPermissionsPanel variant="unverified" />, createTestStore())
    expect(getByText('This domain could not be verified.')).toBeTruthy()
    expect(getByText('Only continue if you trust the source.')).toBeTruthy()
  })

  it('shows the mismatch banner and the trust warning when the domain is invalid', () => {
    const { getByText } = renderWithStore(<ConnectionPermissionsPanel variant="invalid" />, createTestStore())
    expect(getByText("This domain doesn't match the app.")).toBeTruthy()
    expect(getByText('Only continue if you trust the source.')).toBeTruthy()
  })

  it('shows the scam banner without a trust warning when malicious', () => {
    const { getByText, queryByText } = renderWithStore(
      <ConnectionPermissionsPanel variant="malicious" />,
      createTestStore(),
    )
    expect(getByText('This domain is flagged as a known scam.')).toBeTruthy()
    expect(queryByText('Only continue if you trust the source.')).toBeNull()
  })

  // Guards against a regression: `$successBackground` is not a real theme token, so the
  // verified banner used to resolve to no background. The valid token is `$backgroundSuccess`.
  it.each(['verified', 'unverified', 'invalid', 'malicious'] as const)(
    'renders the %s banner with a background colour',
    (v) => {
      const { getByTestId } = renderWithStore(<ConnectionPermissionsPanel variant={v} />, createTestStore())
      const style = getByTestId('wc-permissions-banner').props.style
      const flat = Array.isArray(style) ? Object.assign({}, ...style.flat(Infinity).filter(Boolean)) : style
      expect(flat.backgroundColor).toBeTruthy()
    },
  )

  it('renders an unverified domain in a different colour from a mismatched one', () => {
    const unverified = bannerBackground('unverified')
    const invalid = bannerBackground('invalid')

    expect(unverified).not.toEqual(invalid)
  })

  it('renders a mismatched domain in the same colour as a known scam', () => {
    expect(bannerBackground('invalid')).toEqual(bannerBackground('malicious'))
  })
})
