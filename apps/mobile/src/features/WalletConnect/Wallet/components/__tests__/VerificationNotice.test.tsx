import React from 'react'
import { renderWithStore, createTestStore } from '@/src/tests/test-utils'
import { VerificationNotice } from '../VerificationNotice'

describe('VerificationNotice', () => {
  it('renders nothing for a verified domain', () => {
    const { queryAllByTestId } = renderWithStore(<VerificationNotice variant="verified" />, createTestStore())

    expect(queryAllByTestId(/^wc-verify-notice-.*-alert$/)).toHaveLength(0)
  })

  it.each([
    ['unverified', 'Unverified domain'],
    ['invalid', 'Domain mismatch'],
    ['malicious', 'Known scam'],
  ] as const)('shows the %s notice', (variant, message) => {
    const { getByTestId, getByText } = renderWithStore(<VerificationNotice variant={variant} />, createTestStore())

    expect(getByTestId(`wc-verify-notice-${variant}-alert`)).toBeTruthy()
    expect(getByText(message)).toBeTruthy()
  })
})
